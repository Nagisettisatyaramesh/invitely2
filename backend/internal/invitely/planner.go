package invitely

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
)

// The planner's lists share one set of handlers. Each collection declares its columns, and
// only those columns can be read or written, with the type and limits given here.

type fieldKind int

const (
	kText  fieldKind = iota
	kDate            // yyyy-mm-dd
	kTime            // RFC 3339 timestamp
	kMoney           // non-negative number
	kCount           // non-negative integer
	kBool
)

type field struct {
	kind     fieldKind
	max      int      // longest text
	nullable bool     // empty text is stored as NULL
	oneOf    []string // allowed values
	def      any      // value on insert when the field is missing
}

type collection struct {
	table    string
	order    string
	required string // a text field that must not be empty
	fields   map[string]field
}

var collections = map[string]collection{
	"tasks": {table: "invitely_tasks", order: "CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date, created_at", required: "title", fields: map[string]field{
		"title":    {kind: kText, max: 160},
		"category": {kind: kText, max: 60, def: "General"},
		"due_date": {kind: kDate, nullable: true},
		"done":     {kind: kBool, def: false},
		"assignee": {kind: kText, max: 80, nullable: true},
		"priority": {kind: kText, oneOf: []string{"low", "medium", "high"}, def: "medium"},
	}},
	"expenses": {table: "invitely_expenses", order: "created_at DESC", fields: map[string]field{
		"category": {kind: kText, max: 60, def: "Miscellaneous"},
		"vendor":   {kind: kText, max: 120, def: ""},
		"quoted":   {kind: kMoney, def: 0.0},
		"paid":     {kind: kMoney, def: 0.0},
		"due_date": {kind: kDate, nullable: true},
		"note":     {kind: kText, max: 400, nullable: true},
	}},
	"vendors": {table: "invitely_vendors", order: "created_at DESC", required: "name", fields: map[string]field{
		"category":      {kind: kText, max: 60, def: "Other"},
		"name":          {kind: kText, max: 160},
		"contact_name":  {kind: kText, max: 120, nullable: true},
		"contact_phone": {kind: kText, max: 20, nullable: true},
		"contact_email": {kind: kText, max: 160, nullable: true},
		"quoted":        {kind: kMoney, def: 0.0},
		"paid":          {kind: kMoney, def: 0.0},
		"status":        {kind: kText, oneOf: []string{"Shortlisted", "Contacted", "Negotiating", "Confirmed", "Completed"}, def: "Shortlisted"},
		"arrived":       {kind: kBool, def: false},
		"due_date":      {kind: kDate, nullable: true},
		"note":          {kind: kText, max: 400, nullable: true},
	}},
	"timeline_items": {table: "invitely_timeline_items", order: "sort_order, created_at", required: "title", fields: map[string]field{
		"title":           {kind: kText, max: 160},
		"starts_at":       {kind: kTime, nullable: true},
		"note":            {kind: kText, max: 300, nullable: true},
		"location":        {kind: kText, max: 160, nullable: true},
		"assignee":        {kind: kText, max: 80, nullable: true},
		"vendor":          {kind: kText, max: 120, nullable: true},
		"show_on_website": {kind: kBool, def: false},
		"sort_order":      {kind: kCount, def: 0},
	}},
	"accommodations": {table: "invitely_accommodations", order: "created_at DESC", required: "hotel_name", fields: map[string]field{
		"hotel_name":     {kind: kText, max: 160},
		"rooms_booked":   {kind: kCount, def: 0},
		"guests_count":   {kind: kCount, def: 0},
		"check_in":       {kind: kDate, nullable: true},
		"check_out":      {kind: kDate, nullable: true},
		"payment_status": {kind: kText, oneOf: []string{"Pending", "Partial", "Paid"}, def: "Pending"},
		"note":           {kind: kText, max: 400, nullable: true},
	}},
	"transport_items": {table: "invitely_transport_items", order: "created_at DESC", required: "title", fields: map[string]field{
		"title":        {kind: kText, max: 160},
		"mode":         {kind: kText, max: 40, def: "Vehicle"},
		"details":      {kind: kText, max: 300, nullable: true},
		"guests_count": {kind: kCount, def: 0},
		"time_note":    {kind: kText, max: 120, nullable: true},
	}},
	"event_documents": {table: "invitely_documents", order: "created_at DESC", required: "title", fields: map[string]field{
		"title":     {kind: kText, max: 160},
		"category":  {kind: kText, max: 60, def: "Other"},
		"file_url":  {kind: kText, max: 500},
		"file_name": {kind: kText, max: 200, def: ""},
	}},
}

var dateRe = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)

// cleanValue checks one incoming value against its field and returns what to store.
func cleanValue(name string, f field, raw json.RawMessage) (any, error) {
	if string(raw) == "null" {
		if f.kind == kText && !f.nullable && f.def == nil {
			return nil, fmt.Errorf("%s is required", name)
		}
		if f.nullable {
			return nil, nil
		}
		return f.def, nil
	}
	switch f.kind {
	case kText:
		var s string
		if json.Unmarshal(raw, &s) != nil {
			return nil, fmt.Errorf("%s must be text", name)
		}
		limit := f.max
		if limit == 0 {
			limit = 200 // fields limited to a set of values carry no length of their own
		}
		s = clip(s, limit)
		if len(f.oneOf) > 0 {
			if !contains(f.oneOf, s) {
				return nil, fmt.Errorf("%s is not an allowed value", name)
			}
			return s, nil
		}
		if s == "" && f.nullable {
			return nil, nil
		}
		if s == "" && f.def != nil {
			return f.def, nil
		}
		return s, nil
	case kDate, kTime:
		var s string
		if json.Unmarshal(raw, &s) != nil {
			return nil, fmt.Errorf("%s must be a date", name)
		}
		s = strings.TrimSpace(s)
		if s == "" {
			return nil, nil
		}
		if f.kind == kDate {
			if len(s) > 10 {
				s = s[:10]
			}
			if !dateRe.MatchString(s) {
				return nil, fmt.Errorf("%s must be a date", name)
			}
			return s, nil
		}
		t, err := time.Parse(time.RFC3339, s)
		if err != nil {
			return nil, fmt.Errorf("%s must be a date and time", name)
		}
		return t.UTC().Format(time.RFC3339), nil
	case kMoney, kCount:
		var n float64
		if json.Unmarshal(raw, &n) != nil || math.IsNaN(n) || math.IsInf(n, 0) {
			return nil, fmt.Errorf("%s must be a number", name)
		}
		n = math.Max(0, math.Min(n, 1e12))
		if f.kind == kCount {
			return int64(n), nil
		}
		return math.Round(n*100) / 100, nil
	case kBool:
		var b bool
		if json.Unmarshal(raw, &b) != nil {
			return nil, fmt.Errorf("%s must be true or false", name)
		}
		return b, nil
	}
	return nil, fmt.Errorf("%s cannot be set", name)
}

func lookupCollection(w http.ResponseWriter, r *http.Request) (collection, bool) {
	c, ok := collections[chi.URLParam(r, "coll")]
	if !ok {
		fail(w, http.StatusNotFound, "Not found.")
	}
	return c, ok
}

func (c collection) columns() []string {
	cols := make([]string, 0, len(c.fields))
	for name := range c.fields {
		cols = append(cols, name)
	}
	return cols
}

func (h *Handler) listItems(w http.ResponseWriter, r *http.Request) {
	c, ok := lookupCollection(w, r)
	if !ok {
		return
	}
	cols := append([]string{"id", "event_id", "created_at"}, c.columns()...)
	rows, err := h.DB.QueryContext(r.Context(), `SELECT `+strings.Join(cols, ", ")+` FROM `+c.table+` WHERE event_id = ? ORDER BY `+c.order, accessFrom(r).EventID)
	if err != nil {
		h.serverError(w, err, "list "+c.table)
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		vals := make([]any, len(cols))
		ptrs := make([]any, len(cols))
		for i := range vals {
			ptrs[i] = &vals[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			h.serverError(w, err, "scan "+c.table)
			return
		}
		item := map[string]any{}
		for i, col := range cols {
			item[col] = present(col, c.fields[col], vals[i])
		}
		item["invite_id"] = item["event_id"]
		delete(item, "event_id")
		out = append(out, item)
	}
	writeJSON(w, http.StatusOK, out)
}

// present turns a scanned SQL value into what the web app expects.
func present(col string, f field, v any) any {
	if b, ok := v.([]byte); ok {
		v = string(b)
	}
	if f.kind == kBool {
		switch x := v.(type) {
		case int64:
			return x != 0
		case bool:
			return x
		}
		return false
	}
	return v
}

// addItems inserts one item, or several when the body is {"rows": [...]}.
func (h *Handler) addItems(w http.ResponseWriter, r *http.Request) {
	c, ok := lookupCollection(w, r)
	if !ok {
		return
	}
	var body json.RawMessage
	if err := readJSON(r, 1<<20, &body); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	var batch struct {
		Rows []map[string]json.RawMessage `json:"rows"`
	}
	items := []map[string]json.RawMessage{}
	if json.Unmarshal(body, &batch) == nil && batch.Rows != nil {
		items = batch.Rows
	} else {
		var one map[string]json.RawMessage
		if json.Unmarshal(body, &one) != nil {
			fail(w, http.StatusBadRequest, "Bad request.")
			return
		}
		items = append(items, one)
	}
	if len(items) == 0 || len(items) > 500 {
		fail(w, http.StatusBadRequest, "Send between 1 and 500 items.")
		return
	}
	eventID := accessFrom(r).EventID
	if c.table == "invitely_timeline_items" {
		// New moments go to the end of the running order.
		var n int
		if err := h.DB.QueryRowContext(r.Context(), `SELECT COUNT(*) FROM invitely_timeline_items WHERE event_id = ?`, eventID).Scan(&n); err != nil {
			h.serverError(w, err, "count timeline")
			return
		}
		for i := range items {
			items[i]["sort_order"] = json.RawMessage(fmt.Sprint(n + i))
		}
	}
	tx, err := h.DB.BeginTx(r.Context(), nil)
	if err != nil {
		h.serverError(w, err, "begin")
		return
	}
	defer func() { _ = tx.Rollback() }()
	ids := []string{}
	for _, item := range items {
		cols := []string{"id", "event_id", "created_at"}
		id := newID()
		vals := []any{id, eventID, nowString()}
		for name, f := range c.fields {
			raw, given := item[name]
			var v any
			if given {
				if v, err = cleanValue(name, f, raw); err != nil {
					fail(w, http.StatusBadRequest, err.Error())
					return
				}
			} else if f.def != nil {
				v = f.def
			} else if !f.nullable {
				v = ""
			}
			cols, vals = append(cols, name), append(vals, v)
		}
		if c.required != "" {
			if s, _ := vals[indexOf(cols, c.required)].(string); s == "" {
				fail(w, http.StatusBadRequest, "Give it a name.")
				return
			}
		}
		marks := strings.TrimSuffix(strings.Repeat("?, ", len(cols)), ", ")
		if _, err := tx.ExecContext(r.Context(), `INSERT INTO `+c.table+` (`+strings.Join(cols, ", ")+`) VALUES (`+marks+`)`, vals...); err != nil {
			h.serverError(w, err, "insert "+c.table)
			return
		}
		ids = append(ids, id)
	}
	if err := tx.Commit(); err != nil {
		h.serverError(w, err, "commit")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"ok": true, "ids": ids, "count": len(ids)})
}

func indexOf(list []string, v string) int {
	for i, x := range list {
		if x == v {
			return i
		}
	}
	return -1
}

func (h *Handler) updateItem(w http.ResponseWriter, r *http.Request) {
	c, ok := lookupCollection(w, r)
	if !ok {
		return
	}
	var in map[string]json.RawMessage
	if err := readJSON(r, 64<<10, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	sets, args := []string{}, []any{}
	for name, raw := range in {
		f, known := c.fields[name]
		if !known {
			fail(w, http.StatusBadRequest, name+" cannot be changed.")
			return
		}
		v, err := cleanValue(name, f, raw)
		if err != nil {
			fail(w, http.StatusBadRequest, err.Error())
			return
		}
		if name == c.required {
			if s, _ := v.(string); s == "" {
				fail(w, http.StatusBadRequest, "Give it a name.")
				return
			}
		}
		sets, args = append(sets, name+" = ?"), append(args, v)
	}
	if len(sets) == 0 {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		return
	}
	args = append(args, chi.URLParam(r, "itemId"), accessFrom(r).EventID)
	res, err := h.DB.ExecContext(r.Context(), `UPDATE `+c.table+` SET `+strings.Join(sets, ", ")+` WHERE id = ? AND event_id = ?`, args...)
	if err != nil {
		h.serverError(w, err, "update "+c.table)
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		fail(w, http.StatusNotFound, "Not found.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) deleteItem(w http.ResponseWriter, r *http.Request) {
	c, ok := lookupCollection(w, r)
	if !ok {
		return
	}
	eventID, itemID := accessFrom(r).EventID, chi.URLParam(r, "itemId")
	if c.table == "invitely_documents" {
		// Remove the stored file along with its row.
		var url string
		err := h.DB.QueryRowContext(r.Context(), `SELECT file_url FROM invitely_documents WHERE id = ? AND event_id = ?`, itemID, eventID).Scan(&url)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			h.serverError(w, err, "find document")
			return
		}
		if url != "" {
			h.removeStoredFile(eventID, url)
		}
	}
	if _, err := h.DB.ExecContext(r.Context(), `DELETE FROM `+c.table+` WHERE id = ? AND event_id = ?`, itemID, eventID); err != nil {
		h.serverError(w, err, "delete "+c.table)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) reorderTimeline(w http.ResponseWriter, r *http.Request) {
	var in struct {
		IDs []string `json:"ids"`
	}
	if err := readJSON(r, 64<<10, &in); err != nil || len(in.IDs) > 1000 {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	tx, err := h.DB.BeginTx(r.Context(), nil)
	if err != nil {
		h.serverError(w, err, "begin")
		return
	}
	defer func() { _ = tx.Rollback() }()
	for i, id := range in.IDs {
		if _, err := tx.ExecContext(r.Context(), `UPDATE invitely_timeline_items SET sort_order = ? WHERE id = ? AND event_id = ?`, i, id, accessFrom(r).EventID); err != nil {
			h.serverError(w, err, "reorder")
			return
		}
	}
	if err := tx.Commit(); err != nil {
		h.serverError(w, err, "commit")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// ---------- notes ----------

func (h *Handler) getNotes(w http.ResponseWriter, r *http.Request) {
	var body string
	err := h.DB.QueryRowContext(r.Context(), `SELECT body FROM invitely_notes WHERE event_id = ?`, accessFrom(r).EventID).Scan(&body)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		h.serverError(w, err, "get notes")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"body": body})
}

func (h *Handler) saveNotes(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Body string `json:"body"`
	}
	if err := readJSON(r, 256<<10, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	body := in.Body
	if r := []rune(body); len(r) > 20000 {
		body = string(r[:20000])
	}
	_, err := h.DB.ExecContext(r.Context(),
		`INSERT INTO invitely_notes (event_id, body, updated_at) VALUES (?, ?, ?)
		 ON CONFLICT(event_id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`,
		accessFrom(r).EventID, body, nowString())
	if err != nil {
		h.serverError(w, err, "save notes")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// ---------- team ----------

var emailRe = regexp.MustCompile(`^[^\s@]+@[^\s@]+\.[^\s@]+$`)

func (h *Handler) listTeam(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.QueryContext(r.Context(),
		`SELECT t.id, t.event_id, t.email, t.role, t.invited_at, o.id, o.created_at
		 FROM invitely_team t LEFT JOIN organizers o ON lower(o.email) = t.email
		 WHERE t.event_id = ? ORDER BY t.invited_at DESC`, accessFrom(r).EventID)
	if err != nil {
		h.serverError(w, err, "list team")
		return
	}
	defer rows.Close()
	out := []map[string]any{}
	for rows.Next() {
		var id, eventID, email, role, invitedAt string
		var userID, joinedAt sql.NullString
		if err := rows.Scan(&id, &eventID, &email, &role, &invitedAt, &userID, &joinedAt); err != nil {
			h.serverError(w, err, "scan team")
			return
		}
		out = append(out, map[string]any{
			"id": id, "invite_id": eventID, "email": email, "role": role, "invited_at": invitedAt,
			"accepted_user_id": str(userID), "accepted_at": str(joinedAt),
		})
	}
	writeJSON(w, http.StatusOK, out)
}

func (h *Handler) addTeamMember(w http.ResponseWriter, r *http.Request) {
	if !accessFrom(r).Owner {
		fail(w, http.StatusForbidden, "Only the owner can add people.")
		return
	}
	var in struct {
		Email string `json:"email"`
		Role  string `json:"role"`
	}
	if err := readJSON(r, 4096, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	email := strings.ToLower(clip(in.Email, 200))
	if !emailRe.MatchString(email) {
		fail(w, http.StatusBadRequest, "Enter a valid email.")
		return
	}
	if !contains([]string{"planner", "family", "finance", "vendor"}, in.Role) {
		in.Role = "planner"
	}
	_, err := h.DB.ExecContext(r.Context(), `INSERT INTO invitely_team (id, event_id, email, role, invited_at) VALUES (?, ?, ?, ?, ?)`,
		newID(), accessFrom(r).EventID, email, in.Role, nowString())
	if isUniqueViolation(err) {
		fail(w, http.StatusConflict, "Already invited.")
		return
	}
	if err != nil {
		h.serverError(w, err, "add team member")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]bool{"ok": true})
}

func (h *Handler) removeTeamMember(w http.ResponseWriter, r *http.Request) {
	if !accessFrom(r).Owner {
		fail(w, http.StatusForbidden, "Only the owner can remove people.")
		return
	}
	if _, err := h.DB.ExecContext(r.Context(), `DELETE FROM invitely_team WHERE id = ? AND event_id = ?`, chi.URLParam(r, "tid"), accessFrom(r).EventID); err != nil {
		h.serverError(w, err, "remove team member")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
