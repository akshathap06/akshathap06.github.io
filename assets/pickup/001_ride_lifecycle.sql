-- 001_ride_lifecycle.sql
-- Makes ride matching safe under concurrency and enforces the ride state machine
-- in the database, so the rules hold no matter which client calls the API.
-- Run after server/schema.sql (or setup-database.sql).

-- 1) Drivers with an active subscription can see open ride requests.
--    (The existing SELECT policy only shows rides a user is already part of,
--    so drivers could not see requests to accept them.)
DROP POLICY IF EXISTS "Subscribed drivers can view open requests" ON public.rides;
CREATE POLICY "Subscribed drivers can view open requests" ON public.rides
    FOR SELECT USING (
        status = 'requested'
        AND driver_id IS NULL
        AND EXISTS (
            SELECT 1 FROM public.driver_subscriptions s
            WHERE s.driver_id = auth.uid() AND s.status = 'active'
        )
    );

-- 2) Atomic accept. The conditional UPDATE takes a row lock, and only the first
--    driver whose UPDATE matches "status = 'requested' AND driver_id IS NULL"
--    wins. Any concurrent accept finds zero rows and gets an error instead of
--    silently overwriting the first driver.
CREATE OR REPLACE FUNCTION public.accept_ride(p_ride_id UUID)
RETURNS public.rides
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_ride public.rides;
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM public.driver_subscriptions
        WHERE driver_id = auth.uid() AND status = 'active'
    ) THEN
        RAISE EXCEPTION 'An active driver subscription is required to accept rides';
    END IF;

    UPDATE public.rides
       SET driver_id = auth.uid(),
           status    = 'accepted'
     WHERE id = p_ride_id
       AND status = 'requested'
       AND driver_id IS NULL
    RETURNING * INTO v_ride;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Ride is no longer available';
    END IF;

    RETURN v_ride;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_ride(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_ride(UUID) TO authenticated;

-- 3) Ride state machine. Rejects any status change that skips or reverses a step:
--    requested -> accepted -> en_route -> arrived -> in_progress -> completed
--    and allows cancel from any state before in_progress.
CREATE OR REPLACE FUNCTION public.enforce_ride_transition()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = OLD.status THEN
        RETURN NEW;
    END IF;

    IF (OLD.status, NEW.status) IN (
        ('requested',   'accepted'),
        ('accepted',    'en_route'),
        ('en_route',    'arrived'),
        ('arrived',     'in_progress'),
        ('in_progress', 'completed'),
        ('requested',   'canceled'),
        ('accepted',    'canceled'),
        ('en_route',    'canceled'),
        ('arrived',     'canceled')
    ) THEN
        RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Invalid ride status transition: % -> %', OLD.status, NEW.status;
END;
$$;

DROP TRIGGER IF EXISTS rides_enforce_transition ON public.rides;
CREATE TRIGGER rides_enforce_transition
    BEFORE UPDATE OF status ON public.rides
    FOR EACH ROW EXECUTE FUNCTION public.enforce_ride_transition();
