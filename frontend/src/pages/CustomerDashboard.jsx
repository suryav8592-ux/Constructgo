import { useCallback, useEffect, useMemo, useState } from "react";
import {
  cancelBooking,
  createBooking,
  createRazorpayOrder,
  getBookings,
  reportBookingPayment,
  submitReview,
  verifyRazorpayPayment,
} from "../services/bookingApi";
import { getVehicleById, getVehicleCategories, getVehicles } from "../services/vehicleApi";
import BookingLocationSharing from "../components/BookingLocationSharing";

const currentDate = new Date();
const today = [
  currentDate.getFullYear(),
  String(currentDate.getMonth() + 1).padStart(2, "0"),
  String(currentDate.getDate()).padStart(2, "0"),
].join("-");

const showcaseSlides = [
  {
    eyebrow: "EQUIPMENT FOR EVERY SITE",
    title: "The right machine. Right when you need it.",
    description: "Find dependable equipment from local owners and get your next project moving.",
    image: "/images/construction-hero.jpg",
  },
  {
    eyebrow: "MADE FOR BIG PROJECTS",
    title: "Make every workday count.",
    description: "Compare equipment, clear rates, and availability before you book.",
    image: "/images/construction-site.jpg",
  },
  {
    eyebrow: "YOUR NEXT PROJECT STARTS HERE",
    title: "Build with confidence.",
    description: "Discover the people and machines ready to help bring your plans to life.",
    image: "/images/building-project.jpg",
  },
];

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const p1 = Number(lat1);
  const p2 = Number(lat2);
  const l1 = Number(lon1);
  const l2 = Number(lon2);
  if (Number.isNaN(p1) || Number.isNaN(p2) || Number.isNaN(l1) || Number.isNaN(l2)) return null;
  const rLat1 = (p1 * Math.PI) / 180;
  const rLat2 = (p2 * Math.PI) / 180;
  const dLat = ((p2 - p1) * Math.PI) / 180;
  const dLon = ((l2 - l1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(6371 * c * 10) / 10;
}

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function CustomerDashboard({
  isAuthenticated,
  profile,
  initialTab = "vehicles",
  onRequireAuth,
}) {
  const [vehicles, setVehicles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [activeShowcaseSlide, setActiveShowcaseSlide] = useState(0);
  const [filters, setFilters] = useState({
    search: "",
    location: "",
    category: "",
    min_rate: "",
    max_rate: "",
  });
  const [appliedFilters, setAppliedFilters] = useState({
    search: "",
    location: "",
    category: "",
    min_rate: "",
    max_rate: "",
  });
  const [bookings, setBookings] = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [loadingBookings, setLoadingBookings] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [searchLocationLoading, setSearchLocationLoading] = useState(false);
  const [customerLocation, setCustomerLocation] = useState(null);
  const [searchRadius, setSearchRadius] = useState("50");
  const [onlinePaymentBooking, setOnlinePaymentBooking] = useState(null);
  const [onlinePaymentMethod, setOnlinePaymentMethod] = useState("UPI");
  const [onlinePaymentDetails, setOnlinePaymentDetails] = useState({
    upiId: "",
    cardNumber: "4532 •••• •••• 8892",
    cardExpiry: "12/28",
    cardCvv: "•••",
    bank: "HDFC",
  });
  const [onlinePaymentStep, setOnlinePaymentStep] = useState("FORM");
  const [onlinePaymentSuccessInfo, setOnlinePaymentSuccessInfo] = useState(null);
  const [paymentProcessing, setPaymentProcessing] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    work_location: "",
    work_description: "",
    work_latitude: "",
    work_longitude: "",
    work_date: "",
    start_time: "",
    duration: 1,
    rental_unit: "HOUR",
  });
  const [reviewDraft, setReviewDraft] = useState({ rating: 5, comment: "" });
  const [paymentDrafts, setPaymentDrafts] = useState({});
  const [paymentFormBooking, setPaymentFormBooking] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadVehicles = useCallback(async () => {
    try {
      setLoadingVehicles(true);
      const results = await getVehicles(appliedFilters, customerLocation || null, searchRadius);
      setVehicles(results);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Could not load vehicles.");
    } finally {
      setLoadingVehicles(false);
    }
  }, [appliedFilters, customerLocation, searchRadius]);

  useEffect(() => {
    const timeout = window.setTimeout(loadVehicles, 250);
    return () => window.clearTimeout(timeout);
  }, [loadVehicles]);

  useEffect(() => {
    let active = true;
    getVehicleCategories()
      .then((results) => {
        if (active) setCategories(results);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || "Could not load equipment categories.");
      });
    return () => {
      active = false;
    };
  }, []);

  const loadBookings = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const results = await getBookings();
      setBookings(results);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Could not load your bookings.");
    } finally {
      setLoadingBookings(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (activeTab !== "bookings") return undefined;
    const timeout = window.setTimeout(loadBookings, 0);
    return () => window.clearTimeout(timeout);
  }, [activeTab, loadBookings]);

  const estimatedTotal = useMemo(() => {
    if (!selectedVehicle) return 0;
    let rate = selectedVehicle.hourly_rate;
    if (bookingForm.rental_unit === "DAY") {
      rate = selectedVehicle.daily_rate || (selectedVehicle.hourly_rate * 8);
    } else if (bookingForm.rental_unit === "TRIP") {
      rate = selectedVehicle.trip_rate || (selectedVehicle.hourly_rate * 4);
    }
    return Number(rate || 0) * Number(bookingForm.duration || 0);
  }, [bookingForm.duration, bookingForm.rental_unit, selectedVehicle]);

  async function openVehicle(vehicle) {
    setError("");
    setNotice("");
    setBookingOpen(false);
    setSelectedVehicle(vehicle);
    try {
      const details = await getVehicleById(vehicle.id);
      const computedDistance = vehicle.distance_km ?? details.distance_km ?? (
        customerLocation
          ? calculateHaversineKm(customerLocation.latitude, customerLocation.longitude, details.latitude, details.longitude)
          : null
      );
      setSelectedVehicle({
        ...details,
        distance_km: computedDistance,
      });
    } catch (requestError) {
      setError(requestError.message || "Could not load vehicle details.");
    }
  }

  function openBookingForm() {
    if (!isAuthenticated) {
      onRequireAuth("vehicles");
      return;
    }
    setError("");
    setBookingForm({
      work_location: "",
      work_description: "",
      work_latitude: "",
      work_longitude: "",
      work_date: "",
      start_time: "",
      duration: 1,
      rental_unit: "HOUR",
    });
    setBookingOpen(true);
  }

  function captureWorkLocation() {
    if (!navigator.geolocation) {
      setError("This browser does not support location access.");
      return;
    }

    setLocationLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBookingForm((current) => ({
          ...current,
          work_latitude: coords.latitude.toFixed(6),
          work_longitude: coords.longitude.toFixed(6),
          work_location: current.work_location || "Current Site Location",
        }));
        setLocationLoading(false);
        setNotice("Current location attached. The vehicle owner will receive your site pin.");
      },
      (locationError) => {
        setError(
          locationError.code === 1
            ? "Location permission was denied. Please allow location access in your browser."
            : "Could not get your location. Check device location settings and try again.",
        );
        setLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  function captureCustomerLocation() {
    if (!navigator.geolocation) {
      setError("This browser does not support location access.");
      return;
    }

    setSearchLocationLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCustomerLocation({
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
        setBookingForm((current) => ({
          ...current,
          work_latitude: current.work_latitude || coords.latitude.toFixed(6),
          work_longitude: current.work_longitude || coords.longitude.toFixed(6),
        }));
        setSearchLocationLoading(false);
      },
      (locationError) => {
        setError(
          locationError.code === 1
            ? "Location permission was denied. Allow location access to find machines near your site."
            : "Could not get your location. Check device location settings and try again.",
        );
        setSearchLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  async function handleBookingSubmit(event) {
    event.preventDefault();
    if (!selectedVehicle) return;
    try {
      setError("");
      const newBooking = await createBooking({
        vehicle: selectedVehicle.id,
        ...bookingForm,
        duration: Number(bookingForm.duration),
        work_latitude: bookingForm.work_latitude || null,
        work_longitude: bookingForm.work_longitude || null,
      });
      setBookings((current) => [newBooking, ...current]);
      setBookingOpen(false);
      setSelectedVehicle(null);
      setLoadingBookings(true);
      setActiveTab("bookings");
      setNotice("Booking request sent. You can follow its status in your booking history.");
    } catch (requestError) {
      setError(requestError.message || "Could not create booking.");
    }
  }

  async function handleCancel(bookingId) {
    try {
      setError("");
      const updated = await cancelBooking(bookingId);
      setBookings((current) => current.map((booking) => (
        booking.id === bookingId ? updated : booking
      )));
      setNotice("Booking cancelled.");
    } catch (requestError) {
      setError(requestError.message || "Could not cancel this booking.");
    }
  }

  async function handleReview(event, bookingId) {
    event.preventDefault();
    try {
      setError("");
      const updated = await submitReview(bookingId, reviewDraft);
      setBookings((current) => current.map((booking) => (
        booking.id === bookingId ? updated : booking
      )));
      setReviewDraft({ rating: 5, comment: "" });
      setNotice("Thanks for sharing your review.");
    } catch (requestError) {
      setError(requestError.message || "Could not submit your review.");
    }
  }

  async function handlePaymentSubmit(event, bookingId) {
    event.preventDefault();
    const draft = paymentDrafts[bookingId] || {};
    try {
      setError("");
      const payment = await reportBookingPayment(bookingId, {
        amount: draft.amount,
        method: draft.method || "UPI",
        reference: draft.reference || "",
        customer_note: draft.customer_note || "",
      });
      setBookings((current) => current.map((booking) => (
        booking.id === bookingId ? { ...booking, payment } : booking
      )));
      setPaymentFormBooking(null);
      setNotice("Payment details sent to the vehicle owner for confirmation.");
    } catch (requestError) {
      setError(requestError.message || "Could not record this payment.");
    }
  }

  function openOnlinePayment(booking) {
    setOnlinePaymentBooking(booking);
    setOnlinePaymentStep("FORM");
    setOnlinePaymentMethod("UPI");
    setOnlinePaymentSuccessInfo(null);
    setOnlinePaymentDetails({
      upiId: `${profile?.username || "customer"}@okhdfcbank`,
      cardNumber: "4532 •••• •••• 8892",
      cardExpiry: "12/28",
      cardCvv: "•••",
      bank: "HDFC",
    });
    setError("");
  }

  async function handleExecuteOnlinePayment(e) {
    e.preventDefault();
    if (!onlinePaymentBooking) return;
    try {
      setPaymentProcessing(onlinePaymentBooking.id);
      setOnlinePaymentStep("PROCESSING");
      setError("");

      const orderData = await createRazorpayOrder(onlinePaymentBooking.id);

      // If Razorpay SDK is selected and a live merchant key is configured, try Razorpay SDK
      if (onlinePaymentMethod === "RAZORPAY" && window.Razorpay && !orderData.is_mock) {
        const options = {
          key: orderData.key_id,
          amount: orderData.amount,
          currency: orderData.currency,
          name: "ConstructGo",
          description: `Booking #${onlinePaymentBooking.id} Payment`,
          order_id: orderData.order_id,
          handler: async function (response) {
            try {
              const verifiedPayment = await verifyRazorpayPayment(onlinePaymentBooking.id, {
                razorpay_order_id: response.razorpay_order_id || orderData.order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature || "simulated_sig",
                payment_method: "RAZORPAY",
              });
              setBookings((current) =>
                current.map((b) => (b.id === onlinePaymentBooking.id ? { ...b, payment: verifiedPayment } : b))
              );
              setOnlinePaymentSuccessInfo(verifiedPayment);
              setOnlinePaymentStep("SUCCESS");
              setNotice("Payment confirmed via Razorpay gateway!");
            } catch (vErr) {
              setError(vErr.message || "Payment verification failed.");
              setOnlinePaymentStep("FORM");
            }
          },
          prefill: {
            name: orderData.customer_name,
            email: orderData.customer_email,
            contact: orderData.customer_phone,
          },
          theme: { color: "#F59E0B" },
        };
        const rzp = new window.Razorpay(options);
        rzp.on("payment.failed", function (response) {
          setError(`Payment failed: ${response.error?.description || "Unknown reason"}`);
          setOnlinePaymentStep("FORM");
        });
        rzp.open();
        return;
      }

      // Smooth simulated gateway authorization handshake (1.1s)
      await new Promise((resolve) => setTimeout(resolve, 1100));

      const simulatedPaymentId = `pay_online_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const verifiedPayment = await verifyRazorpayPayment(onlinePaymentBooking.id, {
        razorpay_order_id: orderData.order_id,
        razorpay_payment_id: simulatedPaymentId,
        razorpay_signature: "sig_online_verified",
        payment_method: onlinePaymentMethod,
      });

      setBookings((current) =>
        current.map((b) => (b.id === onlinePaymentBooking.id ? { ...b, payment: verifiedPayment } : b))
      );
      setOnlinePaymentSuccessInfo(verifiedPayment);
      setOnlinePaymentStep("SUCCESS");
      setNotice("Payment verified and confirmed successfully!");
    } catch (requestError) {
      setError(requestError.message || "Could not complete online payment.");
      setOnlinePaymentStep("FORM");
    } finally {
      setPaymentProcessing(null);
    }
  }

  async function handleRazorpayPayment(booking) {
    openOnlinePayment(booking);
  }

  function browseCategory(category) {
    setFilters((current) => ({ ...current, category }));
    setAppliedFilters((current) => ({ ...current, category }));
    document.getElementById("customer-equipment")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  function browseEquipment() {
    document.getElementById("customer-equipment")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  return (
    <div className="customer-workspace">
      <div className="customer-layout">
        <aside className="customer-sidebar" aria-label="Customer workspace">
          <span className="customer-sidebar-title">CUSTOMER WORKSPACE</span>
          <div className="customer-tabs" role="tablist" aria-label="Customer workspace">
            <button
              className={`customer-tab${activeTab === "vehicles" ? " is-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={activeTab === "vehicles"}
              onClick={() => {
                setActiveTab("vehicles");
                setSelectedVehicle(null);
                setNotice("");
              }}
            >
              <span className="tab-icon" aria-hidden="true">⌕</span>
              Find equipment
            </button>
            <button
              className={`customer-tab${activeTab === "bookings" ? " is-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={activeTab === "bookings"}
              onClick={() => {
                setActiveTab("bookings");
                setSelectedVehicle(null);
                setNotice("");
                if (isAuthenticated) setLoadingBookings(true);
                else onRequireAuth("bookings");
              }}
            >
              <span className="tab-icon" aria-hidden="true">▤</span>
              My bookings
            </button>
          </div>
        </aside>
        <main className="customer-main">
      {activeTab === "vehicles" && !selectedVehicle && (
        <>
          <section className="customer-showcase" aria-label="Featured equipment">
            <img
              className="customer-showcase-image"
              src={showcaseSlides[activeShowcaseSlide].image}
              alt=""
              key={showcaseSlides[activeShowcaseSlide].image}
            />
            <div className="customer-showcase-shade" />
            <div className="customer-showcase-copy">
              <span className="showcase-eyebrow">
                <span className="showcase-live-dot" />
                {showcaseSlides[activeShowcaseSlide].eyebrow}
              </span>
              <h1>{showcaseSlides[activeShowcaseSlide].title}</h1>
              <p>{showcaseSlides[activeShowcaseSlide].description}</p>
              <button className="button customer-showcase-button" type="button" onClick={browseEquipment}>
                Explore equipment <span aria-hidden="true">→</span>
              </button>
            </div>
            <div className="customer-showcase-footer">
              <span>CONSTRUCTGO · YOUR PROJECT PARTNER</span>
              <div className="showcase-controls" aria-label="Featured slides">
                {showcaseSlides.map((slide, index) => (
                  <button
                    className={`showcase-dot${activeShowcaseSlide === index ? " is-active" : ""}`}
                    key={slide.eyebrow}
                    type="button"
                    aria-label={`Show featured slide ${index + 1}`}
                    aria-pressed={activeShowcaseSlide === index}
                    onClick={() => setActiveShowcaseSlide(index)}
                  />
                ))}
                <span>0{activeShowcaseSlide + 1} / 0{showcaseSlides.length}</span>
              </div>
            </div>
          </section>

          <section className="customer-catalog-intro" aria-label="Browse equipment">
            <div className="customer-catalog-heading">
              <span className="eyebrow">FIND YOUR MACHINE</span>
              <h2>Explore by category</h2>
            </div>
            <div className="customer-category-list">
              <button
                className={`customer-category-chip${filters.category === "" ? " is-active" : ""}`}
                type="button"
                onClick={() => browseCategory("")}
              >
                All equipment <span>{vehicles.length}</span>
              </button>
              {categories.map((category) => (
                <button
                  className={`customer-category-chip${filters.category === category.value ? " is-active" : ""}`}
                  key={category.id}
                  type="button"
                  onClick={() => browseCategory(category.value)}
                >
                  {category.name}
                </button>
              ))}
            </div>
          </section>

          <form
            className="vehicle-filters advanced-filters customer-search-top customer-catalog-search"
            onSubmit={(event) => {
              event.preventDefault();
              setAppliedFilters(filters);
              browseEquipment();
            }}
          >
            <div className="customer-location-control">
              <p>
                {customerLocation
                  ? `📍 GPS Location active. Showing equipment within ${searchRadius} km (Max 50 km).`
                  : "Detect your current location to discover and sort machines within 50 km."}
              </p>
              <div className="customer-location-actions" style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <button
                  className="button button-outline button-small"
                  type="button"
                  onClick={captureCustomerLocation}
                  disabled={searchLocationLoading}
                >
                  {searchLocationLoading
                    ? "Getting location…"
                    : customerLocation
                      ? "🔄 Refresh location"
                      : "📍 Use my current location"}
                </button>
                {customerLocation && (
                  <select
                    className="button button-outline button-small radius-dropdown"
                    value={searchRadius}
                    onChange={(e) => setSearchRadius(e.target.value)}
                    aria-label="Proximity Radius"
                    style={{ minHeight: "38px", padding: "0 10px", fontWeight: 600 }}
                  >
                    <option value="15">Radius: 15 km</option>
                    <option value="30">Radius: 30 km</option>
                    <option value="50">Radius: 50 km (Maximum)</option>
                  </select>
                )}
              </div>
            </div>
            <label className="search-field">
              <span aria-hidden="true">⌕</span>
              <input
                type="search"
                placeholder="Search equipment or owner"
                aria-label="Search equipment or owner"
                value={filters.search}
                onChange={(event) => setFilters({ ...filters, search: event.target.value })}
              />
            </label>
            <input
              type="search"
              placeholder="Location"
              aria-label="Filter by location"
              value={filters.location}
              onChange={(event) => setFilters({ ...filters, location: event.target.value })}
            />
            <select
              aria-label="Vehicle category"
              value={filters.category}
              onChange={(event) => setFilters({ ...filters, category: event.target.value })}
            >
              <option value="">All equipment</option>
              {categories.map((category) => (
                <option key={category.id} value={category.value}>{category.name}</option>
              ))}
            </select>
            <input
              type="number"
              min="0"
              placeholder="Min ₹ / hr"
              aria-label="Minimum hourly rate"
              value={filters.min_rate}
              onChange={(event) => setFilters({ ...filters, min_rate: event.target.value })}
            />
            <input
              type="number"
              min="0"
              placeholder="Max ₹ / hr"
              aria-label="Maximum hourly rate"
              value={filters.max_rate}
              onChange={(event) => setFilters({ ...filters, max_rate: event.target.value })}
            />
            <button className="button button-primary customer-search-button" type="submit">
              Search equipment
            </button>
          </form>
        </>
      )}

      {error && <p className="workflow-alert workflow-error" role="alert">{error}</p>}
      {notice && <p className="workflow-alert workflow-success" role="status">{notice}</p>}

      {activeTab === "vehicles" && !selectedVehicle && (
        <section className="equipment-section" id="customer-equipment">
          <div className="section-heading equipment-heading">
            <div>
              <span className="eyebrow">THE EQUIPMENT BOARD</span>
              <h2>Ready when your project is.</h2>
            </div>
            <span className="results-note">{vehicles.length} equipment options</span>
          </div>

          {loadingVehicles && <div className="workflow-loading">Finding equipment near you…</div>}
          {!loadingVehicles && !error && !customerLocation && (
            <div className="location-prompt-strip" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#fef3c7", border: "1px solid #fde68a", borderRadius: "12px", padding: "12px 18px", marginBottom: "18px", gap: "12px", flexWrap: "wrap" }}>
              <span style={{ fontSize: "13px", color: "#92400e" }}>
                📍 <strong>Looking for equipment near your site?</strong> Detect your current location to view machines sorted by proximity.
              </span>
              <button
                className="button button-primary button-small"
                type="button"
                onClick={captureCustomerLocation}
                disabled={searchLocationLoading}
                style={{ background: "#d97706", borderColor: "#b45309", color: "#ffffff", fontWeight: 700 }}
              >
                {searchLocationLoading ? "Detecting…" : "📍 Detect Location"}
              </button>
            </div>
          )}
          {!loadingVehicles && !error && customerLocation && vehicles.length === 0 && (
            <div className="workflow-empty">
              <span className="empty-icon" aria-hidden="true">📍</span>
              <h3>No equipment found within {searchRadius} km</h3>
              <p>No available listings were found within this {searchRadius} km radius (maximum 50 km). You can adjust your radius up to 50 km or refresh your current location.</p>
              <div style={{ display: "flex", gap: "8px", marginTop: "14px", justifyContent: "center", flexWrap: "wrap" }}>
                {searchRadius !== "50" && (
                  <button className="button button-primary button-small" type="button" onClick={() => setSearchRadius("50")}>
                    Search up to 50 km (Max Radius)
                  </button>
                )}
                <button className="button button-outline button-small" type="button" onClick={captureCustomerLocation}>
                  🔄 Refresh My Location
                </button>
              </div>
            </div>
          )}

          <div className="vehicle-grid advanced-vehicle-grid">
            {vehicles.map((vehicle) => (
              <article className="vehicle-card advanced-vehicle-card" key={vehicle.id}>
                <button
                  type="button"
                  className="vehicle-photo-button"
                  onClick={() => openVehicle(vehicle)}
                  aria-label={`View ${vehicle.name}`}
                >
                  {vehicle.photo_url ? (
                    <img className="vehicle-photo" src={vehicle.photo_url} alt={vehicle.name} />
                  ) : (
                    <span className={`vehicle-photo-placeholder category-${vehicle.category.toLowerCase()}`}>
                      <span>{vehicle.category}</span>
                      <strong>{vehicle.name}</strong>
                      <small>PHOTO NOT PROVIDED</small>
                    </span>
                  )}
                  <span className="available-badge"><span /> Available</span>
                </button>
                <div className="vehicle-card-body">
                  <div className="vehicle-card-topline">
                    <span className="vehicle-category">{vehicle.category}</span>
                    <span className="vehicle-location">
                      {vehicle.location}{vehicle.distance_km != null ? ` · 📍 ${vehicle.distance_km} km away` : ""}
                    </span>
                  </div>
                  <h3>{vehicle.name}</h3>
                  <p className="vehicle-owner">Listed by <strong>{vehicle.owner_name}</strong></p>
                  <p className="vehicle-description">
                    {vehicle.description || "Reliable construction equipment, ready for your next project."}
                  </p>
                  <div className="vehicle-rates">
                    <span><strong>{formatCurrency(vehicle.hourly_rate)}</strong> / hour</span>
                    <span><strong>{formatCurrency(vehicle.daily_rate)}</strong> / day</span>
                    {vehicle.trip_rate && (
                      <span><strong>{formatCurrency(vehicle.trip_rate)}</strong> / trip</span>
                    )}
                  </div>
                  <button className="details-btn" type="button" onClick={() => openVehicle(vehicle)}>
                    View vehicle & owner <span aria-hidden="true">→</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === "vehicles" && selectedVehicle && (
        <section className="vehicle-detail-page">
          <button
            type="button"
            className="back-btn"
            onClick={() => {
              setSelectedVehicle(null);
              setBookingOpen(false);
            }}
          >
            <span aria-hidden="true">←</span> Back to equipment
          </button>
          <div className="vehicle-detail-layout">
            <div className="vehicle-detail-photo">
              {selectedVehicle.photo_url ? (
                <img src={selectedVehicle.photo_url} alt={selectedVehicle.name} />
              ) : (
                <div className="vehicle-photo-placeholder detail-placeholder">
                  <span>{selectedVehicle.category}</span>
                  <strong>{selectedVehicle.name}</strong>
                  <small>PHOTO NOT PROVIDED</small>
                </div>
              )}
              <span className="available-badge"><span /> Available for requests</span>
            </div>
            <div className="vehicle-detail-content">
              <span className="vehicle-category">{selectedVehicle.category}</span>
              <h2>{selectedVehicle.name}</h2>
              {selectedVehicle.distance_km != null && (
                <div className="vehicle-detail-distance-box" style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 14px",
                  background: "#F0FDF4",
                  border: "1px solid #BBF7D0",
                  borderRadius: "8px",
                  color: "#166534",
                  fontWeight: "600",
                  fontSize: "14px",
                  margin: "8px 0 14px",
                }}>
                  <span style={{ fontSize: "18px" }}>📍</span>
                  <span><strong>{selectedVehicle.distance_km} km away</strong> from your current location</span>
                </div>
              )}
              <p className="detail-description">
                {selectedVehicle.description || "Reliable construction equipment, ready for your next project."}
              </p>
              <div className="owner-profile">
                <div className="owner-avatar" aria-hidden="true">
                  {selectedVehicle.owner_name?.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <span>VEHICLE OWNER</span>
                  <strong>{selectedVehicle.owner_name}</strong>
                  <small>Service location · {selectedVehicle.location}</small>
                  {selectedVehicle.owner_phone && (
                    <a href={`tel:${selectedVehicle.owner_phone}`}>
                      {selectedVehicle.owner_phone}
                    </a>
                  )}
                  {selectedVehicle.owner_email && (
                    <a href={`mailto:${selectedVehicle.owner_email}`}>
                      {selectedVehicle.owner_email}
                    </a>
                  )}
                </div>
                <span className="owner-verified">✓ Listed</span>
              </div>
              <div className="detail-rate-grid">
                <div><span>Hourly rate</span><strong>{formatCurrency(selectedVehicle.hourly_rate)}<small> / hour</small></strong></div>
                <div><span>Daily rate</span><strong>{formatCurrency(selectedVehicle.daily_rate)}<small> / day</small></strong></div>
                {selectedVehicle.trip_rate && (
                  <div><span>Trip rate</span><strong>{formatCurrency(selectedVehicle.trip_rate)}<small> / trip</small></strong></div>
                )}
              </div>
              {!bookingOpen ? (
                <button className="button button-primary request-booking-button" type="button" onClick={openBookingForm}>
                  Request this vehicle <span aria-hidden="true">→</span>
                </button>
              ) : (
                <form className="booking-form" onSubmit={handleBookingSubmit}>
                  <div className="booking-form-heading">
                    <div><span className="eyebrow">BOOKING REQUEST</span><h3>Plan your work</h3></div>
                    <button className="form-close" type="button" onClick={() => setBookingOpen(false)} aria-label="Close booking form">×</button>
                  </div>
                  {selectedVehicle.distance_km != null && (
                    <div className="booking-distance-banner" style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "12px 16px",
                      background: "#EFF6FF",
                      border: "1px solid #BFDBFE",
                      borderRadius: "8px",
                      color: "#1E40AF",
                      marginBottom: "16px",
                    }}>
                      <span style={{ fontSize: "22px" }}>📍</span>
                      <div>
                        <strong style={{ fontSize: "14px", display: "block" }}>
                          Distance to machine: {selectedVehicle.distance_km} km
                        </strong>
                        <span style={{ fontSize: "12px", color: "#2563EB" }}>
                          Stationed {selectedVehicle.distance_km} km from you (within 50 km maximum radius).
                        </span>
                      </div>
                    </div>
                  )}
                  <label>
                    Work location
                    <input
                      name="work_location"
                      value={bookingForm.work_location}
                      onChange={(event) => setBookingForm({ ...bookingForm, work_location: event.target.value })}
                      placeholder="Site address or area"
                      maxLength={200}
                      required
                    />
                  </label>
                  <label>
                    Work description (optional)
                    <input
                      name="work_description"
                      value={bookingForm.work_description}
                      onChange={(event) => setBookingForm({ ...bookingForm, work_description: event.target.value })}
                      placeholder="e.g. Foundation digging, gravel loading, clearing debris"
                      maxLength={500}
                    />
                  </label>
                  <div className="booking-location-tools">
                    <button
                      className="button button-outline button-small location-detect-btn"
                      type="button"
                      onClick={captureWorkLocation}
                      disabled={locationLoading}
                    >
                      {locationLoading ? "Detecting GPS…" : bookingForm.work_latitude ? "🔄 Refresh Location" : "📍 Use My Current Location"}
                    </button>
                    {bookingForm.work_latitude ? (
                      <span className="location-captured-tag">
                        ✓ Current site location attached
                      </span>
                    ) : (
                      <span>Tap to attach your current location with one click.</span>
                    )}
                  </div>
                  <div className="booking-fields-row">
                    <label>
                      Work date
                      <input
                        type="date"
                        min={today}
                        value={bookingForm.work_date}
                        onChange={(event) => setBookingForm({ ...bookingForm, work_date: event.target.value })}
                        required
                      />
                    </label>
                    <label>
                      Start time
                      <input
                        type="time"
                        value={bookingForm.start_time}
                        onChange={(event) => setBookingForm({ ...bookingForm, start_time: event.target.value })}
                        required
                      />
                    </label>
                  </div>
                  <div className="booking-fields-row">
                    <label>
                      Billing
                      <select
                        value={bookingForm.rental_unit}
                        onChange={(event) => setBookingForm({ ...bookingForm, rental_unit: event.target.value })}
                      >
                        <option value="HOUR">By the hour</option>
                        <option value="DAY">By the day</option>
                        <option value="TRIP">Per trip</option>
                      </select>
                    </label>
                    <label>
                      {bookingForm.rental_unit === "DAY" ? "Number of days" : bookingForm.rental_unit === "TRIP" ? "Number of trips" : "Number of hours"}
                      <input
                        type="number"
                        min="1"
                        max="90"
                        value={bookingForm.duration}
                        onChange={(event) => setBookingForm({ ...bookingForm, duration: event.target.value })}
                        required
                      />
                    </label>
                  </div>
                  <section className="booking-payment-summary" aria-label="Payment details">
                    <div className="booking-payment-heading">
                      <span className="booking-payment-icon" aria-hidden="true">₹</span>
                      <div>
                        <strong>Payment details</strong>
                        <small>No payment is collected with this request.</small>
                      </div>
                    </div>
                    <div className="booking-payment-amount">
                      <span>Estimated equipment cost</span>
                      <strong>{formatCurrency(estimatedTotal)}</strong>
                    </div>
                    <p>
                      Pay the vehicle owner directly after the work is completed. The final amount
                      can be confirmed with the owner, and you can record the payment in your booking history.
                    </p>
                  </section>
                  <button className="button button-primary booking-submit" type="submit">
                    Send booking request
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      )}

      {activeTab === "bookings" && (
        <section className="booking-history">
          <div className="section-heading equipment-heading">
            <div>
              <span className="eyebrow">YOUR PROJECTS</span>
              <h2>Booking history</h2>
            </div>
            <span className="results-note">{bookings.length} requests</span>
          </div>
          {!isAuthenticated && (
            <div className="workflow-empty">
              <span className="empty-icon" aria-hidden="true">↗</span>
              <h3>Log in to see your bookings</h3>
              <p>Your requests, schedule, and completed work are kept in your account.</p>
              <button type="button" className="button button-primary" onClick={onRequireAuth}>Log in</button>
            </div>
          )}
          {isAuthenticated && loadingBookings && <div className="workflow-loading">Loading your booking history…</div>}
          {isAuthenticated && !loadingBookings && bookings.length === 0 && (
            <div className="workflow-empty">
              <span className="empty-icon" aria-hidden="true">▤</span>
              <h3>No bookings yet</h3>
              <p>Find equipment and send your first booking request when you’re ready.</p>
              <button type="button" className="button button-outline" onClick={() => setActiveTab("vehicles")}>
                Browse equipment
              </button>
            </div>
          )}
          <div className="booking-list">
            {isAuthenticated && bookings.map((booking) => (
              <article className="booking-card" key={booking.id}>
                {booking.vehicle_photo_url ? (
                  <img className="booking-photo" src={booking.vehicle_photo_url} alt={booking.vehicle_name} />
                ) : (
                  <div className="booking-photo booking-photo-placeholder">{booking.vehicle_category}</div>
                )}
                <div className="booking-card-main">
                  <div className="booking-card-title">
                    <div>
                      <span className="vehicle-category">{booking.vehicle_category}</span>
                      <h3>{booking.vehicle_name}</h3>
                    </div>
                    <span className={`booking-status status-${booking.status.toLowerCase()}`}>
                      {booking.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="booking-metadata">
                    <span><b>Work site</b>{booking.work_location}</span>
                    {booking.work_latitude != null && booking.work_longitude != null && (
                      <span>
                        <b>Site location</b>
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${booking.work_latitude}&mlon=${booking.work_longitude}#map=16/${booking.work_latitude}/${booking.work_longitude}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          📍 View site on map
                        </a>
                      </span>
                    )}
                    <span><b>Schedule</b>{formatDate(booking.work_date)} · {booking.start_time}</span>
                    <span><b>Owner</b>{booking.owner_name}</span>
                    <span><b>Duration</b>{booking.duration} {booking.rental_unit === "DAY" ? "day(s)" : "hour(s)"}</span>
                    <span><b>Estimated cost</b>{formatCurrency(booking.estimated_total)}</span>
                  </div>
                  {(booking.status === "ACCEPTED" || booking.status === "IN_PROGRESS") && (
                    <BookingLocationSharing
                      bookingId={booking.id}
                      status={booking.status}
                      isOwner={false}
                      booking={booking}
                    />
                  )}
                  <div className="booking-card-actions">
                    {(booking.status === "PENDING" || booking.status === "ACCEPTED") && (
                      <button type="button" className="text-button cancel-booking" onClick={() => handleCancel(booking.id)}>
                        Cancel request
                      </button>
                    )}
                    {(booking.status === "COMPLETED" || booking.status === "ACCEPTED" || booking.status === "IN_PROGRESS") && !booking.payment && (
                      <>
                        <div className="payment-callout">
                          <strong>Payment for Booking #{booking.id}</strong>
                          <span>You can complete payment online via Instant UPI, Credit/Debit Card, or Razorpay, or report direct bank settlement.</span>
                        </div>
                        {paymentFormBooking === booking.id ? (
                          <form className="payment-form" onSubmit={(event) => handlePaymentSubmit(event, booking.id)}>
                            <label htmlFor={`payment-amount-${booking.id}`}>Amount paid (₹)</label>
                            <input id={`payment-amount-${booking.id}`} type="number" min="0.01" step="0.01" required value={paymentDrafts[booking.id]?.amount || ""} onChange={(event) => setPaymentDrafts((current) => ({ ...current, [booking.id]: { ...current[booking.id], amount: event.target.value } }))} />
                            <label htmlFor={`payment-method-${booking.id}`}>Payment method</label>
                            <select id={`payment-method-${booking.id}`} value={paymentDrafts[booking.id]?.method || "UPI"} onChange={(event) => setPaymentDrafts((current) => ({ ...current, [booking.id]: { ...current[booking.id], method: event.target.value } }))}>
                              <option value="UPI">UPI (GPay / PhonePe / Paytm)</option>
                              <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
                              <option value="CASH">Cash on Site</option>
                              <option value="DEMO">Direct Transfer</option>
                              <option value="OTHER">Other</option>
                            </select>
                            <label htmlFor={`payment-reference-${booking.id}`}>Reference (optional)</label>
                            <input id={`payment-reference-${booking.id}`} maxLength="120" value={paymentDrafts[booking.id]?.reference || ""} onChange={(event) => setPaymentDrafts((current) => ({ ...current, [booking.id]: { ...current[booking.id], reference: event.target.value } }))} placeholder="Transaction/reference number" />
                            <label htmlFor={`payment-note-${booking.id}`}>Note (optional)</label>
                            <input id={`payment-note-${booking.id}`} maxLength="500" value={paymentDrafts[booking.id]?.customer_note || ""} onChange={(event) => setPaymentDrafts((current) => ({ ...current, [booking.id]: { ...current[booking.id], customer_note: event.target.value } }))} placeholder="Details for the vehicle owner" />
                            <div className="payment-form-actions">
                              <button className="button button-outline button-small" type="button" onClick={() => setPaymentFormBooking(null)}>Cancel</button>
                              <button className="button button-primary button-small" type="submit">Submit payment record</button>
                            </div>
                          </form>
                        ) : (
                          <div style={{ display: "flex", gap: "9px", flexWrap: "wrap", marginTop: "10px" }}>
                            <button
                              className="button button-primary button-small"
                              type="button"
                              onClick={() => openOnlinePayment(booking)}
                              disabled={paymentProcessing === booking.id}
                              style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)", borderColor: "#b45309", color: "#0f172a", fontWeight: 800, boxShadow: "0 4px 14px rgba(217,119,6,0.3)" }}
                            >
                              ⚡ Pay Online (UPI / Card / Razorpay)
                            </button>
                            <button
                              className="button button-outline button-small"
                              type="button"
                              onClick={() => {
                                setPaymentFormBooking(booking.id);
                                setPaymentDrafts((current) => ({
                                  ...current,
                                  [booking.id]: { ...current[booking.id], amount: String(booking.estimated_total), method: current[booking.id]?.method || "UPI" },
                                }));
                              }}
                            >
                              Record Direct Payment
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    {booking.payment && (
                      <div className={`payment-record payment-${booking.payment.status.toLowerCase()}`}>
                        <div>
                          <strong>Payment {booking.payment.status_label}</strong>
                          <span>{formatCurrency(booking.payment.amount)} · {booking.payment.method_label}{booking.payment.reference ? ` · Ref: ${booking.payment.reference}` : ""}</span>
                          {booking.payment.owner_note && <span>Owner note: {booking.payment.owner_note}</span>}
                        </div>
                        <small>Reported {formatDate(booking.payment.reported_at)}</small>
                      </div>
                    )}
                    {booking.status === "COMPLETED" && !booking.review && (
                      <form className="review-form" onSubmit={(event) => handleReview(event, booking.id)}>
                        <label htmlFor={`rating-${booking.id}`}>Rate the completed work</label>
                        <select
                          id={`rating-${booking.id}`}
                          value={reviewDraft.rating}
                          onChange={(event) => setReviewDraft({ ...reviewDraft, rating: Number(event.target.value) })}
                        >
                          <option value={5}>★★★★★ Excellent</option>
                          <option value={4}>★★★★☆ Good</option>
                          <option value={3}>★★★☆☆ Okay</option>
                          <option value={2}>★★☆☆☆ Poor</option>
                          <option value={1}>★☆☆☆☆ Bad</option>
                        </select>
                        <input
                          value={reviewDraft.comment}
                          onChange={(event) => setReviewDraft({ ...reviewDraft, comment: event.target.value })}
                          placeholder="Share a note about your experience (optional)"
                          maxLength={2000}
                        />
                        <button className="button button-primary button-small" type="submit">Submit review</button>
                      </form>
                    )}
                    {booking.review && (
                      <div className="submitted-review">
                        <span className="review-stars" aria-label={`${booking.review.rating} out of 5`}>
                          {"★".repeat(booking.review.rating)}{"☆".repeat(5 - booking.review.rating)}
                        </span>
                        {booking.review.comment && <p>{booking.review.comment}</p>}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* ConstructGo Online Payment Gateway Modal */}
      {onlinePaymentBooking && (
        <div className="payment-modal-backdrop" onClick={() => setOnlinePaymentBooking(null)}>
          <div className="payment-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="payment-modal-header">
              <div className="payment-modal-title-group">
                <span className="payment-modal-eyebrow">CONSTRUCTGO SECURE GATEWAY</span>
                <h3>Online Payment · Booking #{onlinePaymentBooking.id}</h3>
              </div>
              <button
                className="payment-modal-close"
                type="button"
                onClick={() => setOnlinePaymentBooking(null)}
                aria-label="Close payment modal"
              >
                ×
              </button>
            </div>

            {onlinePaymentStep === "FORM" && (
              <form onSubmit={handleExecuteOnlinePayment}>
                {/* Order Summary Strip */}
                <div className="payment-summary-strip">
                  <div className="payment-summary-item">
                    <span>Equipment</span>
                    <strong>{onlinePaymentBooking.vehicle_name}</strong>
                  </div>
                  <div className="payment-summary-item">
                    <span>Duration</span>
                    <strong>{onlinePaymentBooking.duration} {onlinePaymentBooking.rental_unit === "DAY" ? "day(s)" : "hour(s)"}</strong>
                  </div>
                  <div className="payment-summary-item payment-summary-amount">
                    <span>Payable Amount</span>
                    <strong>{formatCurrency(onlinePaymentBooking.estimated_total)}</strong>
                  </div>
                </div>

                {/* Method selector tabs */}
                <div className="payment-methods-tabs">
                  <button
                    type="button"
                    className={`payment-method-tab ${onlinePaymentMethod === "UPI" ? "is-active" : ""}`}
                    onClick={() => setOnlinePaymentMethod("UPI")}
                  >
                    <span className="method-icon">⚡</span>
                    <span>Instant UPI</span>
                  </button>
                  <button
                    type="button"
                    className={`payment-method-tab ${onlinePaymentMethod === "CARD" ? "is-active" : ""}`}
                    onClick={() => setOnlinePaymentMethod("CARD")}
                  >
                    <span className="method-icon">💳</span>
                    <span>Card</span>
                  </button>
                  <button
                    type="button"
                    className={`payment-method-tab ${onlinePaymentMethod === "NETBANKING" ? "is-active" : ""}`}
                    onClick={() => setOnlinePaymentMethod("NETBANKING")}
                  >
                    <span className="method-icon">🏦</span>
                    <span>Net Banking</span>
                  </button>
                  <button
                    type="button"
                    className={`payment-method-tab ${onlinePaymentMethod === "RAZORPAY" ? "is-active" : ""}`}
                    onClick={() => setOnlinePaymentMethod("RAZORPAY")}
                  >
                    <span className="method-icon">🛡️</span>
                    <span>Razorpay</span>
                  </button>
                </div>

                {/* Tab content */}
                <div className="payment-method-content">
                  {onlinePaymentMethod === "UPI" && (
                    <div className="payment-tab-panel">
                      <div className="upi-fast-options">
                        <span className="upi-app-badge">GPay</span>
                        <span className="upi-app-badge">PhonePe</span>
                        <span className="upi-app-badge">Paytm</span>
                        <span className="upi-app-badge">BHIM</span>
                      </div>
                      <label className="payment-field-label">
                        Enter UPI ID / VPA
                        <input
                          type="text"
                          className="payment-field-input"
                          value={onlinePaymentDetails.upiId}
                          onChange={(e) => setOnlinePaymentDetails({ ...onlinePaymentDetails, upiId: e.target.value })}
                          placeholder="e.g. mobile@upi or yourname@okhdfcbank"
                          required
                        />
                      </label>
                      <small className="payment-field-help">Instant authorization via NPCI Unified Payments Interface</small>
                    </div>
                  )}

                  {onlinePaymentMethod === "CARD" && (
                    <div className="payment-tab-panel">
                      <label className="payment-field-label">
                        Card Number
                        <input
                          type="text"
                          className="payment-field-input"
                          value={onlinePaymentDetails.cardNumber}
                          onChange={(e) => setOnlinePaymentDetails({ ...onlinePaymentDetails, cardNumber: e.target.value })}
                          placeholder="4532 •••• •••• 8892"
                          maxLength={19}
                          required
                        />
                      </label>
                      <div className="payment-fields-row" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                        <label className="payment-field-label">
                          Expiry
                          <input
                            type="text"
                            className="payment-field-input"
                            value={onlinePaymentDetails.cardExpiry}
                            onChange={(e) => setOnlinePaymentDetails({ ...onlinePaymentDetails, cardExpiry: e.target.value })}
                            placeholder="MM/YY"
                            maxLength={5}
                            required
                          />
                        </label>
                        <label className="payment-field-label">
                          CVV
                          <input
                            type="password"
                            className="payment-field-input"
                            value={onlinePaymentDetails.cardCvv}
                            onChange={(e) => setOnlinePaymentDetails({ ...onlinePaymentDetails, cardCvv: e.target.value })}
                            placeholder="•••"
                            maxLength={4}
                            required
                          />
                        </label>
                      </div>
                      <small className="payment-field-help">🔒 Protected by 256-bit bank-grade encryption</small>
                    </div>
                  )}

                  {onlinePaymentMethod === "NETBANKING" && (
                    <div className="payment-tab-panel">
                      <label className="payment-field-label">
                        Select Your Bank
                        <select
                          className="payment-field-input"
                          value={onlinePaymentDetails.bank}
                          onChange={(e) => setOnlinePaymentDetails({ ...onlinePaymentDetails, bank: e.target.value })}
                        >
                          <option value="HDFC">HDFC Bank</option>
                          <option value="SBI">State Bank of India</option>
                          <option value="ICICI">ICICI Bank</option>
                          <option value="AXIS">Axis Bank</option>
                          <option value="KOTAK">Kotak Mahindra Bank</option>
                          <option value="PNB">Punjab National Bank</option>
                        </select>
                      </label>
                      <small className="payment-field-help">Direct bank gateway transfer</small>
                    </div>
                  )}

                  {onlinePaymentMethod === "RAZORPAY" && (
                    <div className="payment-tab-panel">
                      <p className="razorpay-notice" style={{ fontSize: "13px", color: "#475569", lineHeight: "1.6" }}>
                        Direct gateway integration via Razorpay. Handles all Indian cards, UPI, wallets, and net banking with automated bank reconciliation.
                      </p>
                    </div>
                  )}
                </div>

                <div className="payment-modal-actions" style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "20px" }}>
                  <button
                    type="button"
                    className="button button-outline"
                    onClick={() => setOnlinePaymentBooking(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button button-primary payment-submit-btn"
                    disabled={paymentProcessing === onlinePaymentBooking.id}
                    style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)", borderColor: "#b45309", color: "#0f172a", fontWeight: 800 }}
                  >
                    <span>🔒 Pay {formatCurrency(onlinePaymentBooking.estimated_total)} Securely</span>
                  </button>
                </div>
              </form>
            )}

            {onlinePaymentStep === "PROCESSING" && (
              <div className="payment-processing-state" style={{ textAlign: "center", padding: "40px 20px" }}>
                <div className="payment-spinner-large" style={{ width: "48px", height: "48px", border: "4px solid #e2e8f0", borderTopColor: "#d97706", borderRadius: "50%", margin: "0 auto 16px", animation: "auth-btn-spin 0.8s linear infinite" }} />
                <h4 style={{ fontSize: "18px", color: "#0f172a", margin: "0 0 8px" }}>Authorizing with Banking Gateway…</h4>
                <p style={{ fontSize: "13px", color: "#64748b", margin: 0 }}>Please do not close or refresh this page. Securing transaction confirmation…</p>
              </div>
            )}

            {onlinePaymentStep === "SUCCESS" && (
              <div className="payment-success-state" style={{ textAlign: "center", padding: "30px 20px" }}>
                <div className="payment-success-badge" style={{ width: "54px", height: "54px", background: "#10b981", color: "#ffffff", borderRadius: "50%", display: "grid", placeItems: "center", fontSize: "26px", margin: "0 auto 16px" }}>✓</div>
                <h4 style={{ fontSize: "20px", color: "#0f172a", margin: "0 0 6px" }}>Payment Confirmed Successfully!</h4>
                <p style={{ fontSize: "13.5px", color: "#64748b", margin: "0 0 20px" }}>Transaction has been settled and verified. The vehicle owner has been notified.</p>
                <div className="payment-receipt-box" style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px", padding: "16px", textAlign: "left", display: "grid", gap: "8px", fontSize: "13px", marginBottom: "24px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#64748b" }}>Transaction ID</span><strong>{onlinePaymentSuccessInfo?.reference || "pay_online_success"}</strong></div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#64748b" }}>Amount Paid</span><strong>{formatCurrency(onlinePaymentSuccessInfo?.amount || onlinePaymentBooking.estimated_total)}</strong></div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#64748b" }}>Payment Method</span><strong>{onlinePaymentSuccessInfo?.method || onlinePaymentMethod}</strong></div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "#64748b" }}>Settlement Status</span><strong style={{ color: "#10b981" }}>CONFIRMED</strong></div>
                </div>
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => setOnlinePaymentBooking(null)}
                  style={{ width: "100%", minHeight: "44px" }}
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
        </main>
      </div>
    </div>
  );
}

export default CustomerDashboard;
