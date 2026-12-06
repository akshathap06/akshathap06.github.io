-- pickUp Database Schema
-- Run this in your Supabase SQL editor

-- Enable RLS on auth schema
ALTER TABLE auth.users ENABLE ROW LEVEL SECURITY;

-- Create custom types
CREATE TYPE user_role AS ENUM ('rider', 'driver', 'both');
CREATE TYPE document_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE ride_status AS ENUM ('requested', 'accepted', 'en_route', 'arrived', 'in_progress', 'completed', 'canceled');
CREATE TYPE subscription_status AS ENUM ('active', 'past_due', 'canceled', 'expired');

-- Profiles table
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    full_name TEXT,
    avatar_url TEXT,
    role user_role NOT NULL DEFAULT 'rider',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Vehicles table
CREATE TABLE public.vehicles (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    driver_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    make TEXT NOT NULL,
    model TEXT NOT NULL,
    year INTEGER NOT NULL,
    color TEXT NOT NULL,
    plate TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Driver documents table
CREATE TABLE public.driver_docs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    driver_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL, -- 'license', 'insurance', 'registration'
    file_path TEXT NOT NULL,
    status document_status DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rides table
CREATE TABLE public.rides (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    rider_id UUID REFERENCES public.profiles(id) NOT NULL,
    driver_id UUID REFERENCES public.profiles(id),
    origin JSONB NOT NULL, -- {lat, lng, address}
    destination JSONB NOT NULL, -- {lat, lng, address}
    distance_km NUMERIC,
    duration_min NUMERIC,
    est_price_cents INTEGER,
    final_price_cents INTEGER,
    status ride_status DEFAULT 'requested',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ratings table
CREATE TABLE public.ratings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ride_id UUID REFERENCES public.rides(id) ON DELETE CASCADE,
    rater_id UUID REFERENCES public.profiles(id) NOT NULL,
    ratee_id UUID REFERENCES public.profiles(id) NOT NULL,
    stars INTEGER CHECK (stars >= 1 AND stars <= 5),
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Driver subscriptions table
CREATE TABLE public.driver_subscriptions (
    driver_id UUID REFERENCES public.profiles(id) PRIMARY KEY,
    status subscription_status DEFAULT 'expired',
    renews_at TIMESTAMPTZ,
    product_id TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_docs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.driver_subscriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Profiles policies
CREATE POLICY "Users can view own profile" ON public.profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON public.profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- Vehicles policies
CREATE POLICY "Drivers can manage own vehicles" ON public.vehicles
    FOR ALL USING (auth.uid() = driver_id);

-- Driver docs policies
CREATE POLICY "Drivers can manage own docs" ON public.driver_docs
    FOR ALL USING (auth.uid() = driver_id);

-- Rides policies
CREATE POLICY "Users can view own rides" ON public.rides
    FOR SELECT USING (auth.uid() = rider_id OR auth.uid() = driver_id);

CREATE POLICY "Riders can create rides" ON public.rides
    FOR INSERT WITH CHECK (auth.uid() = rider_id);

CREATE POLICY "Riders and drivers can update rides" ON public.rides
    FOR UPDATE USING (auth.uid() = rider_id OR auth.uid() = driver_id);

-- Set replica identity for realtime
ALTER TABLE public.rides REPLICA IDENTITY FULL;

-- Ratings policies
CREATE POLICY "Ride participants can view ratings" ON public.ratings
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.rides 
            WHERE rides.id = ratings.ride_id 
            AND (rides.rider_id = auth.uid() OR rides.driver_id = auth.uid())
        )
    );

CREATE POLICY "Ride participants can create ratings" ON public.ratings
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.rides 
            WHERE rides.id = ratings.ride_id 
            AND (rides.rider_id = auth.uid() OR rides.driver_id = auth.uid())
        )
    );

-- Driver subscriptions policies
CREATE POLICY "Drivers can view own subscription" ON public.driver_subscriptions
    FOR SELECT USING (auth.uid() = driver_id);

-- Service role can manage subscriptions (for webhooks)
CREATE POLICY "Service role can manage subscriptions" ON public.driver_subscriptions
    FOR ALL USING (auth.role() = 'service_role');

-- Functions
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, role)
    VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', 'rider');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger for new user creation
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated at trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add updated_at triggers
CREATE TRIGGER handle_updated_at_rides
    BEFORE UPDATE ON public.rides
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER handle_updated_at_driver_subscriptions
    BEFORE UPDATE ON public.driver_subscriptions
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
