package invitely

import (
	"context"
	"time"
)

// Guest lists, replies and wishes are deleted 90 days after the event, as the privacy page
// promises. The invitation itself stays for the host.
const guestDataRetention = 90 * 24 * time.Hour

// PurgeOldGuestData deletes guests, replies and wishes of invitations whose event ended more
// than 90 days ago, and returns how many rows went.
func (h *Handler) PurgeOldGuestData(ctx context.Context) (int64, error) {
	cutoff := time.Now().UTC().Add(-guestDataRetention).Format(time.RFC3339)
	old := `SELECT e.id FROM events e JOIN invitely_invites i ON i.event_id = e.id WHERE e.event_date < ?`
	var total int64
	for _, q := range []string{
		`DELETE FROM attendees WHERE event_id IN (` + old + `)`,
		`DELETE FROM invitely_wishes WHERE event_id IN (` + old + `)`,
	} {
		res, err := h.DB.ExecContext(ctx, q, cutoff)
		if err != nil {
			return total, err
		}
		n, _ := res.RowsAffected()
		total += n
	}
	return total, nil
}

// StartRetention runs PurgeOldGuestData now and then every six hours until ctx ends.
func (h *Handler) StartRetention(ctx context.Context) {
	go func() {
		t := time.NewTicker(6 * time.Hour)
		defer t.Stop()
		for {
			if n, err := h.PurgeOldGuestData(ctx); err != nil {
				h.Logger.Error().Err(err).Msg("invitely: purge old guest data")
			} else if n > 0 {
				h.Logger.Info().Int64("rows", n).Msg("invitely: purged guest data 90 days after the event")
			}
			select {
			case <-ctx.Done():
				return
			case <-t.C:
			}
		}
	}()
}
