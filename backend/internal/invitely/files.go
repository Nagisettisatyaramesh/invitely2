package invitely

import (
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"

	"github.com/go-chi/chi/v5"
)

// Uploaded files live at {UploadsDir}/invitely/{kind}/{eventId}/{random name}. Photos and
// music are shown on the public invitation, so anyone may read them; documents are
// readable only by the people who manage the invitation.

type fileKind struct {
	maxBytes int64
	types    map[string]string // detected content type -> extension
	public   bool
}

var fileKinds = map[string]fileKind{
	"photos": {maxBytes: 10 << 20, public: true, types: map[string]string{
		"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif",
	}},
	"music": {maxBytes: 20 << 20, public: true, types: map[string]string{
		"audio/mpeg": ".mp3", "audio/mp4": ".m4a", "audio/aac": ".aac", "audio/ogg": ".ogg", "audio/wave": ".wav", "audio/wav": ".wav", "video/mp4": ".m4a", "application/ogg": ".ogg",
	}},
	"documents": {maxBytes: 20 << 20, types: map[string]string{
		"application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp",
	}},
}

// Each invitation may store up to this much of each kind of file, so one account cannot
// fill the server's disk.
const maxBytesPerFolder = 500 << 20

func dirSize(dir string) int64 {
	entries, _ := os.ReadDir(dir)
	var total int64
	for _, e := range entries {
		if info, err := e.Info(); err == nil && !e.IsDir() {
			total += info.Size()
		}
	}
	return total
}

var storedName = regexp.MustCompile(`^[A-Za-z0-9]{24}\.[a-z0-9]{2,4}$`)

func (h *Handler) fileDir(kind, owner string) string {
	return filepath.Join(h.UploadsDir, "invitely", kind, owner)
}

func fileURL(kind, owner, name string) string {
	return "/api/v1/invitely/files/" + kind + "/" + owner + "/" + name
}

// sniff reports the content type of a file from its first bytes. MP3 files without an ID3
// tag are not recognised by the standard library, so their frame header is checked too.
func sniff(head []byte) string {
	t, _, _ := mime.ParseMediaType(http.DetectContentType(head))
	if t == "application/octet-stream" && len(head) > 2 && head[0] == 0xFF && head[1]&0xE0 == 0xE0 {
		return "audio/mpeg"
	}
	if t == "application/octet-stream" && len(head) > 12 && string(head[4:8]) == "ftyp" {
		return "audio/mp4"
	}
	return t
}

func (h *Handler) upload(w http.ResponseWriter, r *http.Request) {
	h.saveUpload(w, r, r.URL.Query().Get("kind"), accessFrom(r).EventID)
}

// uploadTemplateArt stores artwork for admin-made templates. It is public, like photos.
func (h *Handler) uploadTemplateArt(w http.ResponseWriter, r *http.Request) {
	h.saveUpload(w, r, "photos", templateArtOwner)
}

// Template artwork is filed under this name in place of an invitation ID.
const templateArtOwner = "templates"

func (h *Handler) saveUpload(w http.ResponseWriter, r *http.Request, kindName, owner string) {
	kind, ok := fileKinds[kindName]
	if !ok {
		fail(w, http.StatusBadRequest, "Unknown upload kind.")
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, kind.maxBytes+(1<<20))
	if err := r.ParseMultipartForm(1 << 20); err != nil {
		fail(w, http.StatusRequestEntityTooLarge, "That file is too large.")
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		fail(w, http.StatusBadRequest, "No file was sent.")
		return
	}
	defer file.Close()
	if header.Size > kind.maxBytes {
		fail(w, http.StatusRequestEntityTooLarge, "That file is too large.")
		return
	}
	head := make([]byte, 512)
	n, _ := io.ReadFull(file, head)
	ext, allowed := kind.types[sniff(head[:n])]
	if !allowed {
		fail(w, http.StatusUnsupportedMediaType, "That type of file is not supported here.")
		return
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		h.serverError(w, err, "rewind upload")
		return
	}
	dir := h.fileDir(kindName, owner)
	if used := dirSize(dir); used+header.Size > maxBytesPerFolder {
		fail(w, http.StatusInsufficientStorage, "This invitation has reached its storage limit. Remove some files first.")
		return
	}
	if err := os.MkdirAll(dir, 0o750); err != nil {
		h.serverError(w, err, "make upload dir")
		return
	}
	name := randomString(24, base62) + ext
	out, err := os.OpenFile(filepath.Join(dir, name), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o640)
	if err != nil {
		h.serverError(w, err, "create upload")
		return
	}
	written, err := io.Copy(out, io.LimitReader(file, kind.maxBytes+1))
	closeErr := out.Close()
	if err != nil || closeErr != nil || written > kind.maxBytes {
		_ = os.Remove(filepath.Join(dir, name))
		fail(w, http.StatusRequestEntityTooLarge, "That file could not be saved.")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"url": fileURL(kindName, owner, name), "name": clip(header.Filename, 200)})
}

// removeStoredFile deletes an uploaded file named by its URL, if it belongs to eventID.
func (h *Handler) removeStoredFile(eventID, url string) {
	parts := strings.Split(strings.TrimPrefix(url, "/api/v1/invitely/files/"), "/")
	if len(parts) != 3 || parts[1] != eventID || !storedName.MatchString(parts[2]) {
		return
	}
	if _, ok := fileKinds[parts[0]]; !ok {
		return
	}
	_ = os.Remove(filepath.Join(h.fileDir(parts[0], eventID), parts[2]))
}

func (h *Handler) deleteUpload(w http.ResponseWriter, r *http.Request) {
	h.removeStoredFile(accessFrom(r).EventID, r.URL.Query().Get("url"))
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) serveFile(w http.ResponseWriter, r *http.Request) {
	kindName, owner, name := chi.URLParam(r, "kind"), chi.URLParam(r, "owner"), chi.URLParam(r, "name")
	var path string
	if kindName == "library" {
		// The shared music library: {UploadsDir}/invitely/library/{file}, any name without a path.
		if owner != "music" || strings.ContainsAny(name, `/\`) || strings.HasPrefix(name, ".") {
			http.NotFound(w, r)
			return
		}
		path = filepath.Join(h.UploadsDir, "invitely", "library", name)
	} else {
		kind, ok := fileKinds[kindName]
		if !ok || !storedName.MatchString(name) || filepath.Base(owner) != owner || owner == "." || owner == ".." {
			http.NotFound(w, r)
			return
		}
		if !kind.public {
			o := h.OrganizerFromRequest(r)
			if o == nil {
				http.NotFound(w, r)
				return
			}
			if a, err := h.access(r.Context(), owner, o); err != nil || a == nil {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Cache-Control", "private, no-store")
		} else {
			// Stored names are random and never reused, so the bytes behind a URL never change.
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		path = filepath.Join(h.fileDir(kindName, owner), name)
	}
	if info, err := os.Stat(path); err != nil || info.IsDir() {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Security-Policy", "default-src 'none'")
	http.ServeFile(w, r, path)
}

// listMusicLibrary lists the shared royalty-free tracks every host can pick from.
func (h *Handler) listMusicLibrary(w http.ResponseWriter, r *http.Request) {
	entries, _ := os.ReadDir(filepath.Join(h.UploadsDir, "invitely", "library"))
	out := []map[string]string{}
	for _, e := range entries {
		name := e.Name()
		ext := strings.ToLower(filepath.Ext(name))
		if e.IsDir() || strings.HasPrefix(name, ".") || !contains([]string{".mp3", ".m4a", ".aac", ".ogg", ".wav"}, ext) {
			continue
		}
		out = append(out, map[string]string{"name": strings.TrimSuffix(name, filepath.Ext(name)), "url": fileURL("library", "music", name)})
	}
	sort.Slice(out, func(i, j int) bool { return out[i]["name"] < out[j]["name"] })
	writeJSON(w, http.StatusOK, out)
}
