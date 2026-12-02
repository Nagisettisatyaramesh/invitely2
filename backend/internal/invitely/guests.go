package invitely

import (
	"context"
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

// Guests are OpenRSVP attendees with an invitely_guests row beside them. The host adds
// guests (invited = TRUE, each with a personal link token); a reply through the open link
// creates an attendee with invited = FALSE.

type guestRow struct {
	ID        string   `json:"id"`
	InviteID  string   `json:"invite_id"`
	Name      string   `json:"name"`
	Phone     *string  `json:"phone"`
	Token     string   `json:"token"`
	Events    []string `json:"events"`
	GroupName *string  `json:"group_name"`
	Meal      *string  `json:"meal"`
	Hotel     *string  `json:"hotel"`
	Transport *string  `json:"transport"`
	SentAt    *string  `json:"sent_at"`
	CreatedAt string   `json:"created_at"`
}

const guestSelect = `SELECT a.id, a.event_id, a.name, g.phone, a.rsvp_token, g.events, g.group_name, g.meal, g.hotel, g.transport, g.sent_at, g.created_at
	FROM attendees a JOIN invitely_guests g ON g.attendee_id = a.id`

func scanGuest(row interface{ Scan(...any) error }) (*guestRow, error) {
	var v guestRow
	var phone, group, meal, hotel, transport, sent sql.NullString
	var events string
	if err := row.Scan(&v.ID, &v.InviteID, &v.Name, &phone, &v.Token, &events, &group, &meal, &hotel, &transport, &sent, &v.CreatedAt); err != nil {
		return nil, err
	}
	v.Phone, v.GroupName, v.Meal, v.Hotel, v.Transport, v.SentAt = str(phone), str(group), str(meal), str(hotel), str(transport), str(sent)
	v.Events = stringList(events)
	return &v, nil
}

func stringList(s string) []string {
	out := []string{}
	_ = json.Unmarshal([]byte(s), &out)
	return out
}

func jsonText(v any) string {
	b, _ := json.Marshal(v)
	return string(b)
}

func (h *Handler) guestByToken(ctx context.Context, eventID, token string) (*guestRow, error) {
	v, err := scanGuest(h.DB.QueryRowContext(ctx, guestSelect+` WHERE a.event_id = ? AND a.rsvp_token = ? AND g.invited`, eventID, token))
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return v, err
}

func (h *Handler) listGuests(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.QueryContext(r.Context(), guestSelect+` WHERE a.event_id = ? AND g.invited ORDER BY g.created_at DESC`, accessFrom(r).EventID)
	if err != nil {
		h.serverError(w, err, "list guests")
		return
	}
	defer rows.Close()
	out := []*guestRow{}
	for rows.Next() {
		v, err := scanGuest(rows)
		if err != nil {
			h.serverError(w, err, "scan guest")
			return
		}
		out = append(out, v)
	}
	writeJSON(w, http.StatusOK, out)
}

var nonDigits = regexp.MustCompile(`[^\d]`)

func cleanEvents(in []string) []string {
	out := []string{}
	for _, e := range in {
		if e = clip(e, 60); e != "" && len(out) < 30 {
			out = append(out, e)
		}
	}
	return out
}

// insertAttendee adds an attendee and its Invitely row in one transaction.
func (h *Handler) insertAttendee(ctx context.Context, eventID, name, status string, ext map[string]any) (string, error) {
	tx, err := h.DB.BeginTx(ctx, nil)
	if err != nil {
		return "", err
	}
	defer func() { _ = tx.Rollback() }()
	id, now := newID(), nowString()
	plusOnes := 0
	if n, ok := ext["party_size"].(int); ok && n > 1 {
		plusOnes = n - 1
	}
	note, _ := ext["note"].(string)
	if _, err := tx.ExecContext(ctx,
		`INSERT INTO attendees (id, event_id, name, email, phone, rsvp_status, rsvp_token, contact_method, dietary_notes, plus_ones, import_source, created_at, updated_at)
		 VALUES (?, ?, ?, '', '', ?, ?, 'email', ?, ?, 'invitely', ?, ?)`,
		id, eventID, name, status, newGuestToken(), clip(note, 500), plusOnes, now, now); err != nil {
		return "", err
	}
	cols := []string{"attendee_id", "event_id", "created_at"}
	vals := []any{id, eventID, now}
	for k, v := range ext {
		cols = append(cols, k)
		vals = append(vals, v)
	}
	marks := strings.TrimSuffix(strings.Repeat("?, ", len(cols)), ", ")
	if _, err := tx.ExecContext(ctx, `INSERT INTO invitely_guests (`+strings.Join(cols, ", ")+`) VALUES (`+marks+`)`, vals...); err != nil {
		return "", err
	}
	return id, tx.Commit()
}

func (h *Handler) addGuests(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Rows []struct {
			Name   string   `json:"name"`
			Phone  string   `json:"phone"`
			Events []string `json:"events"`
		} `json:"rows"`
	}
	if err := readJSON(r, 1<<20, &in); err != nil || len(in.Rows) > 1000 {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	count := 0
	for _, row := range in.Rows {
		name := clip(row.Name, 120)
		if name == "" {
			continue
		}
		phone := nonDigits.ReplaceAllString(row.Phone, "")
		if len(phone) > 15 {
			phone = phone[:15]
		}
		if _, err := h.insertAttendee(r.Context(), accessFrom(r).EventID, name, "pending", map[string]any{
			"invited": true, "phone": nullable(phone), "events": jsonText(cleanEvents(row.Events)),
		}); err != nil {
			h.serverError(w, err, "add guest")
			return
		}
		count++
	}
	if count == 0 {
		fail(w, http.StatusBadRequest, "Nothing to add.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "count": count})
}

func (h *Handler) updateGuest(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Events    *[]string `json:"events"`
		GroupName *string   `json:"group_name"`
		Meal      *string   `json:"meal"`
		Hotel     *string   `json:"hotel"`
		Transport *string   `json:"transport"`
		Sent      *bool     `json:"sent"`
	}
	if err := readJSON(r, 64<<10, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	sets, args := []string{}, []any{}
	if in.Events != nil {
		sets, args = append(sets, "events = ?"), append(args, jsonText(cleanEvents(*in.Events)))
	}
	for col, v := range map[string]*string{"group_name": in.GroupName, "meal": in.Meal, "hotel": in.Hotel, "transport": in.Transport} {
		if v != nil {
			sets, args = append(sets, col+" = ?"), append(args, nullable(clip(*v, 200)))
		}
	}
	if in.Sent != nil {
		var sent any
		if *in.Sent {
			sent = nowString()
		}
		sets, args = append(sets, "sent_at = ?"), append(args, sent)
	}
	if len(sets) == 0 {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		return
	}
	args = append(args, chi.URLParam(r, "gid"), accessFrom(r).EventID)
	res, err := h.DB.ExecContext(r.Context(), `UPDATE invitely_guests SET `+strings.Join(sets, ", ")+` WHERE attendee_id = ? AND event_id = ? AND invited`, args...)
	if err != nil {
		h.serverError(w, err, "update guest")
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		fail(w, http.StatusNotFound, "Not found.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) deleteGuest(w http.ResponseWriter, r *http.Request) {
	if _, err := h.DB.ExecContext(r.Context(), `DELETE FROM attendees WHERE id = ? AND event_id = ?`, chi.URLParam(r, "gid"), accessFrom(r).EventID); err != nil {
		h.serverError(w, err, "delete guest")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// ---------- replies ----------

type rsvpRow struct {
	ID          string          `json:"id"`
	InviteID    string          `json:"invite_id"`
	GuestID     *string         `json:"guest_id"`
	Name        string          `json:"name"`
	Email       *string         `json:"email"`
	Company     *string         `json:"company"`
	Attending   bool            `json:"attending"`
	PartySize   int             `json:"party_size"`
	Events      []string        `json:"events"`
	Note        *string         `json:"note"`
	TicketCode  string          `json:"ticket_code"`
	CheckedInAt *string         `json:"checked_in_at"`
	CreatedAt   string          `json:"created_at"`
	Responses   json.RawMessage `json:"responses"`
}

const rsvpSelect = `SELECT a.id, a.event_id, g.invited, a.name, g.email, g.company, a.rsvp_status, g.party_size, g.attended_events, g.note, g.ticket_code, g.checked_in_at, g.responded_at, g.responses
	FROM attendees a JOIN invitely_guests g ON g.attendee_id = a.id`

func scanRSVP(row interface{ Scan(...any) error }) (*rsvpRow, error) {
	var v rsvpRow
	var invited bool
	var email, company, note, ticket, checked sql.NullString
	var status, events, responses string
	if err := row.Scan(&v.ID, &v.InviteID, &invited, &v.Name, &email, &company, &status, &v.PartySize, &events, &note, &ticket, &checked, &v.CreatedAt, &responses); err != nil {
		return nil, err
	}
	if invited {
		id := v.ID
		v.GuestID = &id
	}
	v.Email, v.Company, v.Note, v.CheckedInAt = str(email), str(company), str(note), str(checked)
	v.TicketCode = ticket.String
	v.Attending = status == "attending"
	v.Events = stringList(events)
	v.Responses = rawJSON(responses, "{}")
	return &v, nil
}

func (h *Handler) listRSVPs(w http.ResponseWriter, r *http.Request) {
	rows, err := h.DB.QueryContext(r.Context(), rsvpSelect+` WHERE a.event_id = ? AND g.responded_at IS NOT NULL ORDER BY g.responded_at DESC`, accessFrom(r).EventID)
	if err != nil {
		h.serverError(w, err, "list rsvps")
		return
	}
	defer rows.Close()
	out := []*rsvpRow{}
	for rows.Next() {
		v, err := scanRSVP(rows)
		if err != nil {
			h.serverError(w, err, "scan rsvp")
			return
		}
		out = append(out, v)
	}
	writeJSON(w, http.StatusOK, out)
}

// clearReply removes a reply. A guest the host added stays on the list, back to "no reply";
// someone who replied through the open link is removed entirely.
func (h *Handler) clearReply(ctx context.Context, eventID, attendeeID string) error {
	var invited bool
	err := h.DB.QueryRowContext(ctx, `SELECT invited FROM invitely_guests WHERE attendee_id = ? AND event_id = ?`, attendeeID, eventID).Scan(&invited)
	if errors.Is(err, sql.ErrNoRows) {
		return nil
	}
	if err != nil {
		return err
	}
	if !invited {
		_, err = h.DB.ExecContext(ctx, `DELETE FROM attendees WHERE id = ? AND event_id = ?`, attendeeID, eventID)
		return err
	}
	if _, err := h.DB.ExecContext(ctx,
		`UPDATE invitely_guests SET responded_at = NULL, email = NULL, company = NULL, party_size = 0, attended_events = '[]', responses = '{}', note = NULL, ticket_code = NULL, checked_in_at = NULL
		 WHERE attendee_id = ? AND event_id = ?`, attendeeID, eventID); err != nil {
		return err
	}
	_, err = h.DB.ExecContext(ctx, `UPDATE attendees SET rsvp_status = 'pending', plus_ones = 0, dietary_notes = '', updated_at = ? WHERE id = ? AND event_id = ?`, nowString(), attendeeID, eventID)
	return err
}

func (h *Handler) deleteRSVP(w http.ResponseWriter, r *http.Request) {
	if err := h.clearReply(r.Context(), accessFrom(r).EventID, chi.URLParam(r, "rid")); err != nil {
		h.serverError(w, err, "delete rsvp")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) updateRSVP(w http.ResponseWriter, r *http.Request) {
	var in struct {
		CheckedIn *bool `json:"checked_in"`
	}
	if err := readJSON(r, 4096, &in); err != nil || in.CheckedIn == nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	var at any
	if *in.CheckedIn {
		at = nowString()
	}
	if _, err := h.DB.ExecContext(r.Context(), `UPDATE invitely_guests SET checked_in_at = ? WHERE attendee_id = ? AND event_id = ? AND responded_at IS NOT NULL`,
		at, chi.URLParam(r, "rid"), accessFrom(r).EventID); err != nil {
		h.serverError(w, err, "update rsvp")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

var ticketInText = regexp.MustCompile(`(?i)([A-Z0-9]{6,12})\s*$`)

func (h *Handler) checkIn(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Code string `json:"code"`
	}
	if err := readJSON(r, 4096, &in); err != nil {
		fail(w, http.StatusBadRequest, "Missing code.")
		return
	}
	raw := strings.TrimSpace(in.Code)
	code := raw
	if m := ticketInText.FindStringSubmatch(raw); m != nil {
		code = m[1]
	}
	code = strings.ToUpper(code)
	if code == "" {
		fail(w, http.StatusBadRequest, "Missing code.")
		return
	}
	eventID := accessFrom(r).EventID
	v, err := scanRSVP(h.DB.QueryRowContext(r.Context(), rsvpSelect+` WHERE a.event_id = ? AND g.ticket_code = ?`, eventID, code))
	if errors.Is(err, sql.ErrNoRows) {
		fail(w, http.StatusNotFound, "No ticket with that code.")
		return
	}
	if err != nil {
		h.serverError(w, err, "check in")
		return
	}
	if !v.Attending {
		writeJSON(w, http.StatusConflict, map[string]any{"error": fmt.Sprintf("%s replied \"not attending\".", v.Name), "rsvp": v})
		return
	}
	if v.CheckedInAt != nil {
		writeJSON(w, http.StatusConflict, map[string]any{"error": fmt.Sprintf("%s already checked in.", v.Name), "rsvp": v, "duplicate": true})
		return
	}
	now := nowString()
	if _, err := h.DB.ExecContext(r.Context(), `UPDATE invitely_guests SET checked_in_at = ? WHERE attendee_id = ? AND event_id = ?`, now, v.ID, eventID); err != nil {
		h.serverError(w, err, "check in")
		return
	}
	v.CheckedInAt = &now
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "rsvp": v})
}

// ---------- public replies ----------

const maxRepliesPerInvite = 1500

type eventReply struct {
	Attending bool `json:"attending"`
	Adults    int  `json:"adults"`
	Children  int  `json:"children"`
	Infants   int  `json:"infants"`
}

func clampInt(v float64, max int) int {
	if math.IsNaN(v) || v < 0 {
		return 0
	}
	if int(v) > max {
		return max
	}
	return int(v)
}

func (h *Handler) submitRSVP(w http.ResponseWriter, r *http.Request) {
	slug := strings.ToLower(chi.URLParam(r, "slug"))
	var in struct {
		Website    string                     `json:"website"`
		StartedAt  float64                    `json:"startedAt"`
		Name       string                     `json:"name"`
		Attending  bool                       `json:"attending"`
		PartySize  float64                    `json:"partySize"`
		Events     []string                   `json:"events"`
		Note       string                     `json:"note"`
		Email      string                     `json:"email"`
		Company    string                     `json:"company"`
		GuestToken string                     `json:"guestToken"`
		Responses  map[string]json.RawMessage `json:"responses"`
	}
	if err := readJSON(r, 64<<10, &in); err != nil {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	// Abuse checks, cheapest first. A bot that fills the hidden field gets a quiet success so
	// it learns nothing; a real person who trips a limit gets a clear message.
	if strings.TrimSpace(in.Website) != "" {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		return
	}
	if in.StartedAt > 0 && float64(time.Now().UnixMilli())-in.StartedAt < 2500 {
		fail(w, http.StatusTooManyRequests, "That was quick. Please check your reply and send it again.")
		return
	}
	ip := clientIP(r)
	if !h.limiter.allow("rsvp:"+ip+":"+slug, 8, time.Hour) || !h.limiter.allow("rsvp:"+ip, 40, time.Hour) {
		fail(w, http.StatusTooManyRequests, "You have sent several replies already. If this is a mistake, please message the hosts directly.")
		return
	}
	name := clip(in.Name, 120)
	if len([]rune(name)) < 2 {
		fail(w, http.StatusBadRequest, "Please add your name.")
		return
	}
	inv, err := h.loadInviteBySlug(r.Context(), slug)
	if err != nil {
		h.serverError(w, err, "rsvp invite")
		return
	}
	if inv == nil || !inv.Published {
		fail(w, http.StatusNotFound, "This invitation is not live.")
		return
	}
	var replies int
	if err := h.DB.QueryRowContext(r.Context(), `SELECT COUNT(*) FROM invitely_guests WHERE event_id = ? AND responded_at IS NOT NULL`, inv.ID).Scan(&replies); err != nil {
		h.serverError(w, err, "count replies")
		return
	}
	if replies >= maxRepliesPerInvite {
		fail(w, http.StatusTooManyRequests, "This invitation is not taking more replies online. Please message the hosts.")
		return
	}

	var guest *guestRow
	if in.GuestToken != "" {
		if guest, err = h.guestByToken(r.Context(), inv.ID, in.GuestToken); err != nil {
			h.serverError(w, err, "rsvp guest")
			return
		}
	}

	// Per-ceremony answers. Only ceremonies this guest is invited to are accepted, and counts are clamped.
	allowed := map[string]bool{}
	for _, e := range summarize(inv.Config).Schedule {
		if e.Key == "" {
			continue
		}
		if guest == nil || len(guest.Events) == 0 || contains(guest.Events, e.Key) {
			allowed[e.Key] = true
		}
	}
	responses := map[string]eventReply{}
	for key := range allowed {
		raw, ok := in.Responses[key]
		if !ok {
			continue
		}
		var rr struct {
			Attending bool    `json:"attending"`
			Adults    float64 `json:"adults"`
			Children  float64 `json:"children"`
			Infants   float64 `json:"infants"`
		}
		_ = json.Unmarshal(raw, &rr)
		if in.Attending && rr.Attending {
			responses[key] = eventReply{Attending: true, Adults: max(1, clampInt(rr.Adults, 20)), Children: clampInt(rr.Children, 20), Infants: clampInt(rr.Infants, 20)}
		} else {
			responses[key] = eventReply{}
		}
	}
	attended := []string{}
	people := clampInt(in.PartySize, 20)
	attending := in.Attending
	if len(responses) > 0 {
		people = 0
		for k, v := range responses {
			if v.Attending {
				attended = append(attended, k)
				people = max(people, v.Adults+v.Children)
			}
		}
		attending = len(attended) > 0
	} else {
		for _, k := range in.Events {
			if allowed[k] && len(attended) < 20 {
				attended = append(attended, k)
			}
		}
	}
	people = min(people, 20)
	status := "declined"
	if attending {
		status = "attending"
	}
	note := clip(in.Note, 1000)
	ext := map[string]any{
		"email": nullable(clip(in.Email, 200)), "company": nullable(clip(in.Company, 200)), "party_size": people,
		"attended_events": jsonText(attended), "responses": jsonText(responses), "note": nullable(note), "responded_at": nowString(),
	}

	// One reply per personal link: a guest who replies twice updates their earlier reply.
	if guest != nil {
		var code sql.NullString
		if err := h.DB.QueryRowContext(r.Context(), `SELECT ticket_code FROM invitely_guests WHERE attendee_id = ?`, guest.ID).Scan(&code); err != nil {
			h.serverError(w, err, "rsvp ticket")
			return
		}
		ticket := code.String
		if ticket == "" {
			ticket = newTicketCode()
		}
		ext["ticket_code"] = ticket
		sets, args := []string{}, []any{}
		for k, v := range ext {
			sets, args = append(sets, k+" = ?"), append(args, v)
		}
		args = append(args, guest.ID, inv.ID)
		if _, err := h.DB.ExecContext(r.Context(), `UPDATE invitely_guests SET `+strings.Join(sets, ", ")+` WHERE attendee_id = ? AND event_id = ?`, args...); err != nil {
			h.serverError(w, err, "update reply")
			return
		}
		if _, err := h.DB.ExecContext(r.Context(), `UPDATE attendees SET rsvp_status = ?, plus_ones = ?, dietary_notes = ?, updated_at = ? WHERE id = ?`,
			status, max(0, people-1), clip(note, 500), nowString(), guest.ID); err != nil {
			h.serverError(w, err, "update attendee")
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "ticketCode": ticket})
		return
	}

	ticket := newTicketCode()
	ext["ticket_code"] = ticket
	ext["invited"] = false
	ext["party_size"] = people
	ext["note"] = note
	if _, err := h.insertAttendee(r.Context(), inv.ID, name, status, ext); err != nil {
		h.serverError(w, err, "insert reply")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "ticketCode": ticket})
}

func contains(list []string, v string) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

// withdrawRSVP lets a guest take back their own reply. The ticket code is the proof: only
// the person who sent the reply has it.
func (h *Handler) withdrawRSVP(w http.ResponseWriter, r *http.Request) {
	code := strings.ToUpper(chi.URLParam(r, "code"))
	if !regexp.MustCompile(`^[A-Z0-9]{6,16}$`).MatchString(code) {
		fail(w, http.StatusBadRequest, "Bad request.")
		return
	}
	if !h.limiter.allow("rsvp-del:"+clientIP(r), 20, time.Hour) {
		fail(w, http.StatusTooManyRequests, "Too many attempts. Please try again later.")
		return
	}
	inv, err := h.loadInviteBySlug(r.Context(), chi.URLParam(r, "slug"))
	if err != nil || inv == nil {
		fail(w, http.StatusNotFound, "Not found.")
		return
	}
	var id string
	err = h.DB.QueryRowContext(r.Context(), `SELECT attendee_id FROM invitely_guests WHERE event_id = ? AND ticket_code = ?`, inv.ID, code).Scan(&id)
	if errors.Is(err, sql.ErrNoRows) {
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		return
	}
	if err == nil {
		err = h.clearReply(r.Context(), inv.ID, id)
	}
	if err != nil {
		h.serverError(w, err, "withdraw reply")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) getTicket(w http.ResponseWriter, r *http.Request) {
	inv, err := h.loadInviteBySlug(r.Context(), chi.URLParam(r, "slug"))
	if err != nil || inv == nil || !inv.Published {
		fail(w, http.StatusNotFound, "Not found.")
		return
	}
	v, err := scanRSVP(h.DB.QueryRowContext(r.Context(), rsvpSelect+` WHERE a.event_id = ? AND g.ticket_code = ?`, inv.ID, strings.ToUpper(chi.URLParam(r, "code"))))
	if err != nil {
		fail(w, http.StatusNotFound, "Not found.")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"name": v.Name, "ticket_code": v.TicketCode, "checked_in_at": v.CheckedInAt, "attending": v.Attending,
		"invite": map[string]any{"id": inv.ID, "slug": inv.Slug, "event_type": inv.EventType, "config": inv.Config},
	})
}
