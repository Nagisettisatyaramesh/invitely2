package invitely

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/rs/zerolog"

	"github.com/kbssrikar7/invitely/backend/internal/auth"
	"github.com/kbssrikar7/invitely/backend/internal/database"
	"github.com/kbssrikar7/invitely/backend/internal/event"
)

// Deps are the parts of the OpenRSVP server this package builds on.
type Deps struct {
	DB         database.DB
	Events     *event.Service
	UploadsDir string
	Logger     zerolog.Logger
	// RequireAuth rejects requests without a valid session.
	RequireAuth func(http.Handler) http.Handler
	// OrganizerFromRequest returns the signed-in organizer, or nil, without rejecting the request.
	OrganizerFromRequest func(r *http.Request) *auth.Organizer
}

type Handler struct {
	Deps
	limiter *limiter
}

func NewHandler(d Deps) *Handler {
	return &Handler{Deps: d, limiter: newLimiter()}
}

type ctxKey int

const accessKey ctxKey = 1

// Access is what the signed-in organizer may do with one invitation.
type Access struct {
	EventID string
	Owner   bool
}

// Routes mounts under /api/v1/invitely.
func (h *Handler) Routes() chi.Router {
	r := chi.NewRouter()

	// Guests and the public invitation page: no account.
	r.Route("/public/invites/{slug}", func(p chi.Router) {
		p.Get("/", h.getPublicInvite)
		p.Post("/rsvp", h.submitRSVP)
		p.Delete("/rsvp/{code}", h.withdrawRSVP)
		p.Get("/tickets/{code}", h.getTicket)
		p.Get("/wishes", h.listPublicWishes)
		p.Post("/wishes", h.addWish)
	})
	r.Get("/templates", h.listPublishedTemplates)
	r.Get("/domain-check", h.domainCheck)
	r.Get("/files/{kind}/{owner}/{name}", h.serveFile)

	r.Group(func(a chi.Router) {
		a.Use(h.RequireAuth)
		a.Get("/invites", h.listInvites)
		a.Post("/invites", h.createInvite)
		a.Get("/music-library", h.listMusicLibrary)

		a.Route("/invites/{id}", func(i chi.Router) {
			i.Use(h.requireManage)
			i.Get("/", h.getInvite)
			i.Patch("/", h.updateInvite)
			i.Delete("/", h.deleteInvite)
			i.Get("/access", h.getAccess)

			i.Get("/guests", h.listGuests)
			i.Post("/guests", h.addGuests)
			i.Patch("/guests/{gid}", h.updateGuest)
			i.Delete("/guests/{gid}", h.deleteGuest)

			i.Get("/rsvps", h.listRSVPs)
			i.Patch("/rsvps/{rid}", h.updateRSVP)
			i.Delete("/rsvps/{rid}", h.deleteRSVP)
			i.Post("/checkin", h.checkIn)

			i.Get("/c/{coll}", h.listItems)
			i.Post("/c/{coll}", h.addItems)
			i.Patch("/c/{coll}/{itemId}", h.updateItem)
			i.Delete("/c/{coll}/{itemId}", h.deleteItem)
			i.Post("/timeline/reorder", h.reorderTimeline)

			i.Get("/wishes", h.listWishes)
			i.Delete("/wishes/{wid}", h.deleteWish)

			i.Get("/notes", h.getNotes)
			i.Put("/notes", h.saveNotes)

			i.Get("/team", h.listTeam)
			i.Post("/team", h.addTeamMember)
			i.Delete("/team/{tid}", h.removeTeamMember)

			i.Post("/uploads", h.upload)
			i.Delete("/uploads", h.deleteUpload)
		})

		a.Route("/admin/templates", func(ad chi.Router) {
			ad.Use(auth.RequireAdmin())
			ad.Get("/", h.listAllTemplates)
			ad.Post("/uploads", h.uploadTemplateArt)
			ad.Put("/{key}", h.saveTemplate)
			ad.Delete("/{key}", h.deleteTemplate)
		})
	})
	return r
}

// access works out whether organizer o can manage invitation eventID: the owner, an
// OpenRSVP co-host, or someone on the invitation's team by verified email.
func (h *Handler) access(ctx context.Context, eventID string, o *auth.Organizer) (*Access, error) {
	var ownerID string
	err := h.DB.QueryRowContext(ctx,
		`SELECT e.organizer_id FROM events e JOIN invitely_invites i ON i.event_id = e.id WHERE e.id = ?`, eventID,
	).Scan(&ownerID)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if ownerID == o.ID {
		return &Access{EventID: eventID, Owner: true}, nil
	}
	var n int
	err = h.DB.QueryRowContext(ctx,
		`SELECT (SELECT COUNT(*) FROM event_cohosts WHERE event_id = ? AND organizer_id = ?)
		      + (SELECT COUNT(*) FROM invitely_team WHERE event_id = ? AND email = ?)`,
		eventID, o.ID, eventID, strings.ToLower(o.Email),
	).Scan(&n)
	if err != nil {
		return nil, err
	}
	if n > 0 {
		return &Access{EventID: eventID}, nil
	}
	return nil, nil
}

// requireManage answers 404 for invitations the organizer cannot manage, so their
// existence is not revealed.
func (h *Handler) requireManage(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		o := auth.OrganizerFromContext(r.Context())
		if o == nil {
			fail(w, http.StatusUnauthorized, "Sign in first.")
			return
		}
		a, err := h.access(r.Context(), chi.URLParam(r, "id"), o)
		if err != nil {
			h.Logger.Error().Err(err).Msg("invitely: access check")
			fail(w, http.StatusInternalServerError, "Something went wrong.")
			return
		}
		if a == nil {
			fail(w, http.StatusNotFound, "Not found.")
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), accessKey, a)))
	})
}

func accessFrom(r *http.Request) *Access {
	a, _ := r.Context().Value(accessKey).(*Access)
	return a
}

func (h *Handler) getAccess(w http.ResponseWriter, r *http.Request) {
	a := accessFrom(r)
	writeJSON(w, http.StatusOK, map[string]bool{"can_manage": true, "is_owner": a.Owner})
}

func (h *Handler) serverError(w http.ResponseWriter, err error, what string) {
	h.Logger.Error().Err(err).Msg("invitely: " + what)
	fail(w, http.StatusInternalServerError, "Something went wrong. Please try again.")
}
