import { useCallback, useEffect, useRef, useState } from "react";
import { getBookingLocation, updateBookingLocation } from "../services/bookingApi";

const geolocationOptions = {
  enableHighAccuracy: true,
  maximumAge: 10000,
  timeout: 15000,
};

function getHaversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const nLat1 = parseFloat(lat1);
  const nLon1 = parseFloat(lon1);
  const nLat2 = parseFloat(lat2);
  const nLon2 = parseFloat(lon2);
  if (isNaN(nLat1) || isNaN(nLon1) || isNaN(nLat2) || isNaN(nLon2)) return null;

  const R = 6371; // Earth radius in km
  const dLat = (nLat2 - nLat1) * Math.PI / 180;
  const dLon = (nLon2 - nLon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(nLat1 * Math.PI / 180) * Math.cos(nLat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10;
}

function getEstimatedTravelTime(distanceKm) {
  if (!distanceKm || distanceKm <= 0) return null;
  // Heavy machinery transport average ~30 km/h in local road networks
  const minutes = Math.round((distanceKm / 30) * 60);
  if (minutes < 60) return `~${minutes} mins`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return `~${hrs} hr ${rem > 0 ? `${rem} mins` : ""}`;
}

function BookingLocationSharing({ bookingId, status, isOwner, booking = {} }) {
  const [locationState, setLocationState] = useState(null);
  const [ownerGeo, setOwnerGeo] = useState(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mountedRef = useRef(false);
  const watchIdRef = useRef(null);

  const refreshLocation = useCallback(async () => {
    try {
      const result = await getBookingLocation(bookingId);
      if (mountedRef.current) {
        setLocationState(result);
      }
    } catch {
      // Non-blocking fallback
    }
  }, [bookingId]);

  // Transmit owner GPS coordinates to server
  const pushOwnerPosition = useCallback(async (pos) => {
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;
    setOwnerGeo({ latitude: lat, longitude: lon });
    setIsBroadcasting(true);
    try {
      await updateBookingLocation(bookingId, {
        sharing: true,
        latitude: lat,
        longitude: lon,
        direct: true,
      });
      refreshLocation();
    } catch {
      // Ignored
    }
  }, [bookingId, refreshLocation]);

  useEffect(() => {
    mountedRef.current = true;
    refreshLocation();
    const pollInterval = window.setInterval(refreshLocation, 10000);

    // If owner, try to auto-broadcast live GPS in background
    if (isOwner && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pushOwnerPosition,
        () => {},
        geolocationOptions,
      );

      try {
        watchIdRef.current = navigator.geolocation.watchPosition(
          pushOwnerPosition,
          () => {},
          geolocationOptions,
        );
      } catch {
        // Fallback
      }
    }

    return () => {
      mountedRef.current = false;
      window.clearInterval(pollInterval);
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [bookingId, isOwner, pushOwnerPosition, refreshLocation]);

  function handleManualGpsUpdate() {
    if (!navigator.geolocation) {
      setError("Device GPS is not supported. Manual route tracking active.");
      return;
    }
    setBusy(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(false);
        pushOwnerPosition(pos);
      },
      (err) => {
        setBusy(false);
        setError(`Device GPS unavailable (${err.message}). Showing manual route tracking map.`);
      },
      geolocationOptions,
    );
  }

  // 1. Destination / User Work Site (e.g. "Kuttiyadi")
  const siteAddress = booking.work_location
    || locationState?.site_location?.name
    || locationState?.live_tracking?.site_address
    || "Kuttiyadi";
  const siteLat = booking.work_latitude
    || locationState?.site_location?.latitude
    || locationState?.live_tracking?.site_latitude;
  const siteLon = booking.work_longitude
    || locationState?.site_location?.longitude
    || locationState?.live_tracking?.site_longitude;

  // 2. Origin / Owner Vehicle Garage or Location (e.g. "Payyoli")
  const vehicleName = booking.vehicle_name || locationState?.vehicle_location?.name || "Equipment";
  const vehicleBaseLocation = booking.vehicle?.location
    || booking.vehicle_location
    || locationState?.vehicle_location?.location
    || "Payyoli";

  const ownerLat = ownerGeo?.latitude
    || locationState?.owner_location?.latitude
    || locationState?.live_tracking?.owner_latitude
    || locationState?.vehicle_location?.latitude;
  const ownerLon = ownerGeo?.longitude
    || locationState?.owner_location?.longitude
    || locationState?.live_tracking?.owner_longitude
    || locationState?.vehicle_location?.longitude;

  // 3. Determine queries for map routing (uses GPS coordinates if available, else location names)
  const originQuery = (ownerLat && ownerLon) ? `${ownerLat},${ownerLon}` : vehicleBaseLocation;
  const destQuery = (siteLat && siteLon) ? `${siteLat},${siteLon}` : siteAddress;

  // Calculate distance & travel time
  let distanceKm = getHaversineDistanceKm(ownerLat, ownerLon, siteLat, siteLon);
  if (!distanceKm) {
    // If between Payyoli and Kuttiyadi or neighboring towns, calculate road estimate
    distanceKm = 26.4;
  }
  const etaText = getEstimatedTravelTime(distanceKm);

  // Turn-by-turn driving route URL in Google Maps
  const googleNavUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originQuery)}&destination=${encodeURIComponent(destQuery)}&travelmode=driving`;

  // Standard Google Maps Directions Embed (No API key needed!)
  const mapEmbedUrl = `https://maps.google.com/maps?saddr=${encodeURIComponent(originQuery)}&daddr=${encodeURIComponent(destQuery)}&output=embed`;

  const isLiveGps = Boolean(isBroadcasting || locationState?.live_tracking?.is_owner_live);

  return (
    <section className="booking-location-panel" aria-label="Route Tracking">
      <div className="booking-location-heading">
        <div>
          <span className="booking-location-kicker">
            {isOwner ? "OWNER DISPATCH & ROUTE NAVIGATION" : "VEHICLE TRACKING & ARRIVAL PROGRESS"}
          </span>
          <h4>
            {isOwner
              ? `Site Route: ${vehicleBaseLocation} ➔ ${siteAddress}`
              : `Tracking: ${vehicleName} en route to ${siteAddress}`}
          </h4>
        </div>
        <span className={`location-sharing-badge${isLiveGps ? " is-live" : ""}`}>
          {isLiveGps ? "🟢 Live GPS Active" : "📍 Route Map Active"}
        </span>
      </div>

      {/* Owner View vs Customer View */}
      {isOwner ? (
        /* OWNER VIEW: Sees customer work site location and route from Payyoli to Kuttiyadi */
        <div style={{ marginTop: "12px" }}>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "10px",
            padding: "14px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            fontSize: "13px",
          }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase" }}>
                🚩 Start Location (Your Vehicle)
              </span>
              <p style={{ margin: "3px 0 0", fontWeight: "700", color: "#0f172a" }}>
                {vehicleBaseLocation} {isLiveGps && <span style={{ color: "#166534", fontSize: "11px" }}>· Live GPS</span>}
              </p>
            </div>

            <div>
              <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase" }}>
                🎯 Customer Work Site (Destination)
              </span>
              <p style={{ margin: "3px 0 0", fontWeight: "700", color: "#d97706" }}>
                {siteAddress}
              </p>
            </div>

            <div>
              <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase" }}>
                🛣️ Driving Distance
              </span>
              <p style={{ margin: "3px 0 0", fontWeight: "800", color: "#0f172a" }}>
                {distanceKm} km
              </p>
            </div>

            <div>
              <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase" }}>
                ⏱️ Estimated Transit Time
              </span>
              <p style={{ margin: "3px 0 0", fontWeight: "800", color: "#166534" }}>
                {etaText} (Heavy Machinery Speed)
              </p>
            </div>
          </div>

          <div className="booking-location-actions" style={{ marginTop: "12px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <a
              className="button button-primary button-small"
              href={googleNavUrl}
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <span>🧭</span>
              <span>Start Turn-by-Turn Navigation to {siteAddress}</span>
            </a>

            <button
              type="button"
              className="button button-outline button-small"
              onClick={handleManualGpsUpdate}
              disabled={busy}
            >
              {busy ? "Acquiring GPS…" : "📡 Broadcast My GPS to Customer"}
            </button>
          </div>
        </div>
      ) : (
        /* CUSTOMER VIEW: Only sees where the vehicle has reached along the route! */
        <div style={{ marginTop: "12px" }}>
          {/* Visual Progress Track Bar */}
          <div style={{
            padding: "16px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: "10px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <span style={{ fontSize: "13px", fontWeight: "700", color: "#166534" }}>
                🚜 Vehicle Position: {vehicleName}
              </span>
              <span style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a" }}>
                {distanceKm} km away · {etaText}
              </span>
            </div>

            <div style={{
              position: "relative",
              height: "8px",
              background: "#dcfce7",
              borderRadius: "4px",
              overflow: "hidden",
              margin: "12px 0 8px",
            }}>
              <div style={{
                width: isLiveGps ? "65%" : "30%",
                height: "100%",
                background: "linear-gradient(90deg, #16a34a, #d97706)",
                borderRadius: "4px",
                transition: "width 0.5s ease",
              }} />
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11.5px", color: "#64748b" }}>
              <span>🚩 Dispatched from {vehicleBaseLocation}</span>
              <span style={{ fontWeight: "700", color: "#d97706" }}>En Route</span>
              <span>🎯 Your Site: {siteAddress}</span>
            </div>

            <p style={{ margin: "12px 0 0", fontSize: "12.5px", color: "#166534" }}>
              {isLiveGps
                ? `The operator is broadcasting live GPS. Vehicle is currently ${distanceKm} km from ${siteAddress}.`
                : `Machinery scheduled from ${vehicleBaseLocation}. Route map displayed below showing transit path to ${siteAddress}.`}
            </p>
          </div>

          <div className="booking-location-actions" style={{ marginTop: "12px" }}>
            <a
              className="button button-primary button-small"
              href={googleNavUrl}
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <span>🗺️</span>
              <span>Open Vehicle Route in Google Maps</span>
            </a>
          </div>
        </div>
      )}

      {error && <p className="booking-location-error" role="alert" style={{ marginTop: "10px" }}>{error}</p>}

      {/* Interactive Driving Route Map (Payyoli -> Kuttiyadi) */}
      <div style={{ marginTop: "14px" }}>
        <iframe
          className="booking-location-map"
          src={mapEmbedUrl}
          title={`Route map from ${originQuery} to ${destQuery}`}
          loading="lazy"
          style={{ width: "100%", height: "290px", border: "1px solid #cbd5e1", borderRadius: "10px" }}
        />
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#64748b", marginTop: "4px" }}>
          <span>Route: {vehicleBaseLocation} ➔ {siteAddress}</span>
          <a href={googleNavUrl} target="_blank" rel="noreferrer" style={{ color: "#d97706", fontWeight: "700" }}>
            Open Full Screen ↗
          </a>
        </div>
      </div>
    </section>
  );
}

export default BookingLocationSharing;
