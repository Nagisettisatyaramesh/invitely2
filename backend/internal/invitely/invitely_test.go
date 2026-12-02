package invitely

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/rs/zerolog"
	"github.com/stretchr/testify/require"

	"github.com/kbssrikar7/invitely/backend/internal/auth"
	"github.com/kbssrikar7/invitely/backend/internal/database"
	"github.com/kbssrikar7/invitely/backend/internal/event"
	"github.com/kbssrikar7/invitely/backend/internal/testutil"
)

// testServer wires the Invitely routes with a fake sign-in: the X-Test-User header names
// the organizer making the request.
type testServer struct {
	t   *testing.T
	db  database.DB
	h   http.Handler
	inv *Handler
}

func newTestServer(t *testing.T) *testServer {
	t.Helper()
	db := testutil.NewTestDB(t)
	events := event.NewService(event.NewStore(db), 30)
	organizers := map[string]*auth.Organizer{}
	for _, o := range []*auth.Organizer{
		{ID: "owner", Email: "owner@example.com"},
		{ID: "stranger", Email: "stranger@example.com"},
		{ID: "planner", Email: "planner@example.com"},
		{ID: "admin", Email: "admin@example.com", IsAdmin: true},
	} {
		organizers[o.ID] = o
		_, err := db.ExecContext(context.Background(), `INSERT INTO organizers (id, email, name, created_at, updated_at) VALUES (?, ?, '', ?, ?)`, o.ID, o.Email, nowString(), nowString())
		require.NoError(t, err)
	}
	who := func(r *http.Request) *auth.Organizer { return organizers[r.Header.Get("X-Test-User")] }
	inv := NewHandler(Deps{
		DB:         db,
		Events:     events,
		UploadsDir: t.TempDir(),
		Logger:     zerolog.Nop(),
		RequireAuth: func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				o := who(r)
				if o == nil {
					fail(w, http.StatusUnauthorized, "unauthorized")
					return
				}
				next.ServeHTTP(w, r.WithContext(auth.ContextWithOrganizer(r.Context(), o)))
			})
		},
		OrganizerFromRequest: who,
	})
	return &testServer{t: t, db: db, h: inv.Routes(), inv: inv}
}

func (s *testServer) do(user, method, path string, body any) (int, map[string]any, []any) {
	s.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		require.NoError(s.t, json.NewEncoder(&buf).Encode(body))
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if user != "" {
		req.Header.Set("X-Test-User", user)
	}
	rr := httptest.NewRecorder()
	s.h.ServeHTTP(rr, req)
	var obj map[string]any
	var list []any
	_ = json.Unmarshal(rr.Body.Bytes(), &obj)
	_ = json.Unmarshal(rr.Body.Bytes(), &list)
	return rr.Code, obj, list
}

const weddingConfig = `{"hosts":{"name1":"Meera","name2":"Arjun"},"event":{"dateTime":"2027-02-14T10:30:00+05:30"},"schedule":[{"key":"haldi"},{"key":"wedding"}],"extras":{"wishBook":true}}`

func (s *testServer) createPublished(slug string) string {
	s.t.Helper()
	code, out, _ := s.do("owner", "POST", "/invites", map[string]any{"slug": slug, "event_type": "wedding", "config": json.RawMessage(weddingConfig)})
	require.Equal(s.t, http.StatusCreated, code, out)
	id := out["id"].(string)
	code, _, _ = s.do("owner", "PATCH", "/invites/"+id, map[string]any{"published": true})
	require.Equal(s.t, http.StatusOK, code)
	return id
}

func TestOnlyManagersReachAnInvitation(t *testing.T) {
	s := newTestServer(t)
	id := s.createPublished("meera-arjun")

	for _, path := range []string{"/invites/" + id, "/invites/" + id + "/guests", "/invites/" + id + "/rsvps", "/invites/" + id + "/c/tasks", "/invites/" + id + "/wishes"} {
		code, _, _ := s.do("stranger", "GET", path, nil)
		require.Equal(t, http.StatusNotFound, code, path)
	}
	code, _, _ := s.do("stranger", "PATCH", "/invites/"+id, map[string]any{"published": false})
	require.Equal(t, http.StatusNotFound, code)
	code, _, list := s.do("stranger", "GET", "/invites", nil)
	require.Equal(t, http.StatusOK, code)
	require.Empty(t, list)

	// A team member can manage it but not delete it or change the team.
	code, _, _ = s.do("owner", "POST", "/invites/"+id+"/team", map[string]any{"email": "Planner@Example.com", "role": "planner"})
	require.Equal(t, http.StatusCreated, code)
	code, _, _ = s.do("planner", "GET", "/invites/"+id+"/guests", nil)
	require.Equal(t, http.StatusOK, code)
	code, _, _ = s.do("planner", "DELETE", "/invites/"+id, nil)
	require.Equal(t, http.StatusForbidden, code)
	code, _, _ = s.do("planner", "POST", "/invites/"+id+"/team", map[string]any{"email": "x@example.com"})
	require.Equal(t, http.StatusForbidden, code)
}

func TestDraftsAreHiddenFromGuests(t *testing.T) {
	s := newTestServer(t)
	code, out, _ := s.do("owner", "POST", "/invites", map[string]any{"slug": "draft-one", "event_type": "birthday", "config": json.RawMessage(`{}`)})
	require.Equal(t, http.StatusCreated, code)
	code, _, _ = s.do("", "GET", "/public/invites/draft-one/", nil)
	require.Equal(t, http.StatusNotFound, code)
	code, _, _ = s.do("stranger", "GET", "/public/invites/draft-one/", nil)
	require.Equal(t, http.StatusNotFound, code)
	code, _, _ = s.do("owner", "GET", "/public/invites/draft-one/", nil)
	require.Equal(t, http.StatusOK, code, out)
}

func TestRepliesOnlyCountInvitedCeremonies(t *testing.T) {
	s := newTestServer(t)
	id := s.createPublished("meera-arjun")
	code, _, _ := s.do("owner", "POST", "/invites/"+id+"/guests", map[string]any{"rows": []map[string]any{{"name": "Ravi", "phone": "+91 98765 43210", "events": []string{"wedding"}}}})
	require.Equal(t, http.StatusOK, code)
	_, _, guests := s.do("owner", "GET", "/invites/"+id+"/guests", nil)
	token := guests[0].(map[string]any)["token"].(string)

	reply := map[string]any{"name": "Ravi", "attending": true, "guestToken": token, "responses": map[string]any{
		"haldi":   map[string]any{"attending": true, "adults": 2},
		"wedding": map[string]any{"attending": true, "adults": 50, "children": 1},
	}}
	code, out, _ := s.do("", "POST", "/public/invites/meera-arjun/rsvp", reply)
	require.Equal(t, http.StatusOK, code, out)
	_, _, rsvps := s.do("owner", "GET", "/invites/"+id+"/rsvps", nil)
	require.Len(t, rsvps, 1)
	r := rsvps[0].(map[string]any)
	require.Equal(t, []any{"wedding"}, r["events"], "haldi is not on this guest's invitation")
	require.EqualValues(t, 20, r["party_size"], "counts are capped")

	// Replying again through the same link updates the reply instead of adding one.
	code, _, _ = s.do("", "POST", "/public/invites/meera-arjun/rsvp", reply)
	require.Equal(t, http.StatusOK, code)
	_, _, rsvps = s.do("owner", "GET", "/invites/"+id+"/rsvps", nil)
	require.Len(t, rsvps, 1)
}

func TestHiddenFieldQuietlyDropsBots(t *testing.T) {
	s := newTestServer(t)
	id := s.createPublished("meera-arjun")
	code, _, _ := s.do("", "POST", "/public/invites/meera-arjun/rsvp", map[string]any{"name": "Bot", "attending": true, "website": "spam"})
	require.Equal(t, http.StatusOK, code)
	_, _, rsvps := s.do("owner", "GET", "/invites/"+id+"/rsvps", nil)
	require.Empty(t, rsvps)
}

func TestPlannerRejectsUnknownColumns(t *testing.T) {
	s := newTestServer(t)
	id := s.createPublished("meera-arjun")
	code, out, _ := s.do("owner", "POST", "/invites/"+id+"/c/tasks", map[string]any{"title": "Book venue"})
	require.Equal(t, http.StatusCreated, code, out)
	taskID := out["ids"].([]any)[0].(string)
	code, _, _ = s.do("owner", "PATCH", "/invites/"+id+"/c/tasks/"+taskID, map[string]any{"event_id": "someone-else"})
	require.Equal(t, http.StatusBadRequest, code)
	code, _, _ = s.do("owner", "POST", "/invites/"+id+"/c/tasks", map[string]any{"title": "x", "priority": "urgent"})
	require.Equal(t, http.StatusBadRequest, code)
	code, _, _ = s.do("owner", "GET", "/invites/"+id+"/c/organizers", nil)
	require.Equal(t, http.StatusNotFound, code)
}

// Fields limited to a set of values accept every value in the set, not just reject others.
func TestPlannerAcceptsAllowedValues(t *testing.T) {
	s := newTestServer(t)
	id := s.createPublished("meera-arjun")
	for _, c := range []struct {
		coll string
		body map[string]any
	}{
		{"tasks", map[string]any{"title": "Book venue", "priority": "high"}},
		{"tasks", map[string]any{"title": "Order cards", "priority": "low"}},
		{"vendors", map[string]any{"name": "Lens & Light", "status": "Confirmed"}},
		{"vendors", map[string]any{"name": "Caterer", "status": "Negotiating"}},
		{"accommodations", map[string]any{"hotel_name": "Taj", "payment_status": "Partial"}},
	} {
		code, out, _ := s.do("owner", "POST", "/invites/"+id+"/c/"+c.coll, c.body)
		require.Equal(t, http.StatusCreated, code, "%s %v: %v", c.coll, c.body, out)
	}
	_, _, vendors := s.do("owner", "GET", "/invites/"+id+"/c/vendors", nil)
	require.Len(t, vendors, 2)
	require.Contains(t, []any{"Confirmed", "Negotiating"}, vendors[0].(map[string]any)["status"])
}

func TestUploadsCheckTheRealFileType(t *testing.T) {
	s := newTestServer(t)
	id := s.createPublished("meera-arjun")
	send := func(content []byte) int {
		var body bytes.Buffer
		mw := multipart.NewWriter(&body)
		fw, _ := mw.CreateFormFile("file", "photo.png")
		_, _ = fw.Write(content)
		_ = mw.Close()
		req := httptest.NewRequest("POST", "/invites/"+id+"/uploads?kind=photos", &body)
		req.Header.Set("Content-Type", mw.FormDataContentType())
		req.Header.Set("X-Test-User", "owner")
		rr := httptest.NewRecorder()
		s.h.ServeHTTP(rr, req)
		return rr.Code
	}
	require.Equal(t, http.StatusUnsupportedMediaType, send([]byte("<script>alert(1)</script>")))
	require.Equal(t, http.StatusUnsupportedMediaType, send([]byte(`<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>`)))
	png := []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde")
	require.Equal(t, http.StatusCreated, send(png))
}

func TestTemplateAdminIsForAdminsOnly(t *testing.T) {
	s := newTestServer(t)
	body := map[string]any{"data": map[string]any{"name": "Rainbow"}, "published": true}
	code, _, _ := s.do("owner", "PUT", "/admin/templates/rainbow", body)
	require.Equal(t, http.StatusForbidden, code)
	code, _, _ = s.do("admin", "PUT", "/admin/templates/rainbow", body)
	require.Equal(t, http.StatusOK, code)
	_, _, list := s.do("", "GET", "/templates", nil)
	require.Len(t, list, 1)
}

func TestGuestDataIsPurged90DaysAfterTheEvent(t *testing.T) {
	s := newTestServer(t)
	id := s.createPublished("old-wedding")
	code, _, _ := s.do("owner", "POST", "/invites/"+id+"/guests", map[string]any{"rows": []map[string]any{{"name": "Ravi"}}})
	require.Equal(t, http.StatusOK, code)
	_, err := s.db.ExecContext(context.Background(), `INSERT INTO invitely_wishes (id, event_id, name, message, created_at) VALUES ('w1', ?, 'Ravi', 'Congratulations', ?)`, id, nowString())
	require.NoError(t, err)

	// Not yet: the wedding is in the future.
	n, err := s.inv.PurgeOldGuestData(context.Background())
	require.NoError(t, err)
	require.Zero(t, n)

	_, err = s.db.ExecContext(context.Background(), `UPDATE events SET event_date = ? WHERE id = ?`, time.Now().UTC().AddDate(0, 0, -91).Format(time.RFC3339), id)
	require.NoError(t, err)
	n, err = s.inv.PurgeOldGuestData(context.Background())
	require.NoError(t, err)
	require.EqualValues(t, 2, n)
	_, _, guests := s.do("owner", "GET", "/invites/"+id+"/guests", nil)
	require.Empty(t, guests)
	code, _, _ = s.do("owner", "GET", "/invites/"+id, nil)
	require.Equal(t, http.StatusOK, code, "the invitation itself stays")
}
