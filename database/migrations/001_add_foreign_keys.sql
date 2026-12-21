-- Migrasi 001: Menambahkan Foreign Key (referential integrity) antar tabel tiket.
-- Bersifat idempoten (aman dijalankan berulang kali di PostgreSQL / Supabase).
-- Catatan: Jika database lama memiliki baris orphan (ticket_id tanpa induk di tabel tickets),
-- gunakan klausa NOT VALID lalu bersihkan data orphan sebelum menjalankan VALIDATE CONSTRAINT.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_ticket_arrival_proofs_ticket'
  ) THEN
    ALTER TABLE public.ticket_arrival_proofs
      ADD CONSTRAINT fk_ticket_arrival_proofs_ticket
      FOREIGN KEY (ticket_id) REFERENCES public.tickets (id)
      ON DELETE CASCADE
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_ticket_extensions_ticket'
  ) THEN
    ALTER TABLE public.ticket_extensions
      ADD CONSTRAINT fk_ticket_extensions_ticket
      FOREIGN KEY (ticket_id) REFERENCES public.tickets (id)
      ON DELETE CASCADE
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_ticket_members_ticket'
  ) THEN
    ALTER TABLE public.ticket_members
      ADD CONSTRAINT fk_ticket_members_ticket
      FOREIGN KEY (ticket_id) REFERENCES public.tickets (id)
      ON DELETE CASCADE
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_ticket_soft_deletes_ticket'
  ) THEN
    ALTER TABLE public.ticket_soft_deletes
      ADD CONSTRAINT fk_ticket_soft_deletes_ticket
      FOREIGN KEY (ticket_id) REFERENCES public.tickets (id)
      ON DELETE CASCADE
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_ticket_timeline_ticket'
  ) THEN
    ALTER TABLE public.ticket_timeline
      ADD CONSTRAINT fk_ticket_timeline_ticket
      FOREIGN KEY (ticket_id) REFERENCES public.tickets (id)
      ON DELETE CASCADE
      NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_notifications_ticket'
  ) THEN
    ALTER TABLE public.notifications
      ADD CONSTRAINT fk_notifications_ticket
      FOREIGN KEY (ticket_id) REFERENCES public.tickets (id)
      ON DELETE SET NULL
      NOT VALID;
  END IF;
END $$;

-- Setelah memastikan tidak ada data orphan, jalankan validasi penuh:
-- ALTER TABLE public.ticket_arrival_proofs VALIDATE CONSTRAINT fk_ticket_arrival_proofs_ticket;
-- ALTER TABLE public.ticket_extensions VALIDATE CONSTRAINT fk_ticket_extensions_ticket;
-- ALTER TABLE public.ticket_members VALIDATE CONSTRAINT fk_ticket_members_ticket;
-- ALTER TABLE public.ticket_soft_deletes VALIDATE CONSTRAINT fk_ticket_soft_deletes_ticket;
-- ALTER TABLE public.ticket_timeline VALIDATE CONSTRAINT fk_ticket_timeline_ticket;
-- ALTER TABLE public.notifications VALIDATE CONSTRAINT fk_notifications_ticket;
