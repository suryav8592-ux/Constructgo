import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createOwnerVehicle,
  downloadOwnerVehicleDocument,
  getOwnerBookings,
  getOwnerDemoPayouts,
  getOwnerVehicles,
  updateOwnerBookingStatus,
  updateOwnerPaymentStatus,
  updateOwnerProfile,
  updateOwnerVehicle,
} from "../services/ownerApi";
import { getVehicleCategories } from "../services/vehicleApi";
import BookingLocationSharing from "../components/BookingLocationSharing";

const initialVehicleForm = {
  name: "",
  category: "JCB",
  registration_number: "",
  description: "",
  location: "",
  latitude: "",
  longitude: "",
  hourly_rate: "",
  daily_rate: "",
  available: true,
};

const initialProfileForm = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  business_name: "",
  service_area: "",
};

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTimestamp(value) {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function OwnerDashboard({
  isAuthenticated,
  profile,
}) {
  const [vehicles, setVehicles] = useState([]);
  const [vehicleCategories, setVehicleCategories] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [earningsSummary, setEarningsSummary] = useState({
    confirmed_earnings: "0",
  });
  const [activeTab, setActiveTab] = useState("overview");
  const [vehicleForm, setVehicleForm] = useState(initialVehicleForm);
  const [profileForm, setProfileForm] = useState(() => (
    profile
      ? {
        first_name: profile.first_name || "",
        last_name: profile.last_name || "",
        email: profile.email || "",
        phone: profile.phone || "",
        business_name: profile.business_name || "",
        service_area: profile.service_area || "",
      }
      : initialProfileForm
  ));
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [documentFile, setDocumentFile] = useState(null);
  const [vehicleFormOpen, setVehicleFormOpen] = useState(false);
  const [loading, setLoading] = useState(
    isAuthenticated && profile?.role === "OWNER",
  );
  const [saving, setSaving] = useState(false);
  const [vehicleLocationLoading, setVehicleLocationLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadWorkspace = useCallback(async () => {
    if (!isAuthenticated || profile?.role !== "OWNER") return;
    try {
      const [vehicleResults, bookingResults, categoryResults, earningsResults] = await Promise.all([
        getOwnerVehicles(),
        getOwnerBookings(),
        getVehicleCategories(),
        getOwnerDemoPayouts(),
      ]);
      setVehicles(vehicleResults);
      setBookings(bookingResults);
      setVehicleCategories(categoryResults);
      setEarningsSummary(earningsResults);
    } catch (requestError) {
      setError(requestError.message || "Could not load your owner workspace.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, profile?.role]);

  useEffect(() => {
    const timeout = window.setTimeout(loadWorkspace, 0);
    return () => window.clearTimeout(timeout);
  }, [loadWorkspace]);

  const stats = useMemo(() => ({
    totalVehicles: vehicles.length,
    availableVehicles: vehicles.filter((vehicle) => vehicle.available).length,
    pendingRequests: bookings.filter((booking) => booking.status === "PENDING").length,
    completedWork: bookings.filter((booking) => booking.status === "COMPLETED").length,
    completedWorkEstimate: bookings
      .filter((booking) => booking.status === "COMPLETED")
      .reduce((total, booking) => total + Number(booking.payment?.amount || booking.final_amount || booking.estimated_total || 0), 0),
    pendingPaymentReports: bookings
      .filter((booking) => (booking.payment?.status === "SUBMITTED" || booking.payment_status === "SUBMITTED"))
      .reduce((total, booking) => total + Number(booking.payment?.amount || booking.final_amount || 0), 0),
    confirmedEarnings: earningsSummary.confirmed_earnings,
  }), [vehicles, bookings, earningsSummary.confirmed_earnings]);

  function beginCreateVehicle() {
    setActiveTab("vehicles");
    setEditingVehicle(null);
    setVehicleForm(initialVehicleForm);
    setPhotoFile(null);
    setDocumentFile(null);
    setVehicleFormOpen(true);
    setError("");
    setNotice("");
  }

  function beginEditVehicle(vehicle) {
    setEditingVehicle(vehicle);
    setVehicleForm({
      name: vehicle.name,
      category: vehicle.category,
      registration_number: vehicle.registration_number || "",
      description: vehicle.description || "",
      location: vehicle.location,
      latitude: vehicle.latitude ?? "",
      longitude: vehicle.longitude ?? "",
      hourly_rate: vehicle.hourly_rate,
      daily_rate: vehicle.daily_rate || "",
      available: vehicle.available,
    });
    setPhotoFile(null);
    setDocumentFile(null);
    setVehicleFormOpen(true);
    setError("");
    setNotice("");
  }

  function captureVehicleLocation() {
    if (!navigator.geolocation) {
      setError("This browser does not support location access.");
      return;
    }

    setVehicleLocationLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setVehicleForm((current) => ({
          ...current,
          latitude: coords.latitude.toFixed(6),
          longitude: coords.longitude.toFixed(6),
          location: current.location || "Current Fleet Base",
        }));
        setVehicleLocationLoading(false);
      },
      (locationError) => {
        setError(
          locationError.code === 1
            ? "Location permission was denied. Please allow location access in your browser."
            : "Could not get your location. Check device location settings and try again.",
        );
        setVehicleLocationLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  async function handleVehicleSubmit(event) {
    event.preventDefault();
    const formData = new FormData();
    Object.entries(vehicleForm).forEach(([key, value]) => {
      if (value !== "" && value !== null) formData.append(key, value);
    });
    if (photoFile) formData.append("photo", photoFile);
    if (documentFile) formData.append("document", documentFile);

    try {
      setSaving(true);
      setError("");
      const result = editingVehicle
        ? await updateOwnerVehicle(editingVehicle.id, formData)
        : await createOwnerVehicle(formData);
      setVehicles((current) => editingVehicle
        ? current.map((vehicle) => vehicle.id === result.id ? result : vehicle)
        : [result, ...current]);
      setVehicleFormOpen(false);
      setNotice(
        result.approved
          ? "Vehicle listing saved."
          : "Vehicle submitted for admin review. The administrator will verify your ownership documents before approving the listing.",
      );
    } catch (requestError) {
      setError(requestError.message || "Could not save your vehicle listing.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAvailability(vehicle) {
    const formData = new FormData();
    formData.append("available", String(!vehicle.available));
    try {
      setError("");
      const updated = await updateOwnerVehicle(vehicle.id, formData);
      setVehicles((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(`${vehicle.name} is now ${updated.available ? "available" : "unavailable"}.`);
    } catch (requestError) {
      setError(requestError.message || "Could not update availability.");
    }
  }

  async function handleProfileSubmit(event) {
    event.preventDefault();
    try {
      setSaving(true);
      setError("");
      const updated = await updateOwnerProfile(profileForm);
      setProfileForm({
        first_name: updated.first_name || "",
        last_name: updated.last_name || "",
        email: updated.email || "",
        phone: updated.phone || "",
        business_name: updated.business_name || "",
        service_area: updated.service_area || "",
      });
      setNotice("Your owner profile has been updated.");
    } catch (requestError) {
      setError(requestError.message || "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDocumentDownload(vehicle) {
    try {
      const file = await downloadOwnerVehicleDocument(vehicle.id);
      const fileUrl = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = `${vehicle.name}-ownership-document`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    } catch (requestError) {
      setError(requestError.message || "Could not download this document.");
    }
  }

  async function changeBookingStatus(booking, nextStatus) {
    try {
      setError("");
      const updated = await updateOwnerBookingStatus(booking.id, nextStatus);
      setBookings((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(`Booking #${booking.id} updated to ${nextStatus.replace("_", " ").toLowerCase()}.`);
    } catch (requestError) {
      setError(requestError.message || "Could not update this booking.");
    }
  }

  async function handlePaymentStatus(payment, status) {
    const owner_note = status === "DISPUTED"
      ? window.prompt("Briefly explain why you are disputing this payment:") || ""
      : "";
    if (status === "DISPUTED" && !owner_note.trim()) return;
    let updatedPayment;
    try {
      setError("");
      updatedPayment = await updateOwnerPaymentStatus(
        payment.id,
        status,
        owner_note,
      );
      setBookings((current) => current.map((booking) => (
        booking.payment?.id === updatedPayment.id
          ? { ...booking, payment: updatedPayment }
          : booking
      )));
      setNotice(status === "CONFIRMED" ? "Payment receipt confirmed." : "Payment marked for review.");
    } catch (requestError) {
      setError(requestError.message || "Could not update payment status.");
      return;
    }

    if (status === "CONFIRMED") {
      try {
        setEarningsSummary(await getOwnerDemoPayouts());
      } catch (requestError) {
        setError(`Payment confirmed, but earnings could not be refreshed: ${requestError.message}`);
      }
    }
  }

  if (!isAuthenticated) {
    return (
      <div className="owner-gate">
        <span className="owner-gate-icon" aria-hidden="true">CG</span>
        <span className="eyebrow">CONSTRUCTGO / OWNER</span>
        <h1>Your equipment business, in one place.</h1>
        <p>The vehicle-owner workspace is available to existing owner accounts.</p>
      </div>
    );
  }

  if (!profile) {
    return <div className="workflow-loading">Loading your account…</div>;
  }

  if (profile.role !== "OWNER" && !profile.is_superuser) {
    return (
      <div className="owner-gate">
        <span className="owner-gate-icon" aria-hidden="true">!</span>
        <span className="eyebrow">OWNER ACCOUNT REQUIRED</span>
        <h1>Owner workspace unavailable.</h1>
        <p>This account does not have access to vehicle-owner management.</p>
      </div>
    );
  }

  return (
    <div className="owner-workspace">
      <div className="owner-layout">
        <aside className="owner-sidebar" aria-label="Owner management">
          <span className="owner-sidebar-title">VEHICLE OWNER</span>
          {[
            ["overview", "Dashboard overview"],
            ["profile", "Profile & settings"],
            ["vehicles", "Vehicles, photos & documents"],
            ["requests", "Booking requests & history"],
            ["earnings", "Fleet earnings"],
          ].map(([tab, label], index) => (
            <button
              className={`owner-sidebar-item${activeTab === tab ? " is-active" : ""}`}
              key={tab}
              type="button"
              onClick={() => {
                setActiveTab(tab);
                setError("");
                setNotice("");
              }}
            >
              <span>{index + 1}</span>{label}
            </button>
          ))}
        </aside>
        <main className="owner-main">
          {profile.verification_status === "PENDING" && (
            <div className="owner-verification-banner banner-pending" style={{ padding: "16px 20px", background: "#FEF3C7", border: "1px solid #F59E0B", borderRadius: "10px", margin: "16px 0", color: "#92400E" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "22px" }}>⏳</span>
                <div>
                  <strong style={{ fontSize: "15px", display: "block" }}>Owner Verification in Progress</strong>
                  <span style={{ fontSize: "13px" }}>Your owner profile and credentials are under review by the administrator. Once approved, your vehicles will be visible to nearby customers.</span>
                </div>
              </div>
            </div>
          )}
          {profile.verification_status === "REJECTED" && (
            <div className="owner-verification-banner banner-rejected" style={{ padding: "16px 20px", background: "#FEE2E2", border: "1px solid #EF4444", borderRadius: "10px", margin: "16px 0", color: "#991B1B" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "22px" }}>❌</span>
                <div>
                  <strong style={{ fontSize: "15px", display: "block" }}>Owner Verification Declined</strong>
                  <span style={{ fontSize: "13px" }}>Reason: {profile.rejection_reason || "Submitted business credentials did not meet criteria. Please update your profile or contact admin."}</span>
                </div>
              </div>
            </div>
          )}
          {profile.verification_status === "SUSPENDED" && (
            <div className="owner-verification-banner banner-suspended" style={{ padding: "16px 20px", background: "#F1F5F9", border: "1px solid #64748B", borderRadius: "10px", margin: "16px 0", color: "#334155" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "22px" }}>⚠️</span>
                <div>
                  <strong style={{ fontSize: "15px", display: "block" }}>Account Suspended</strong>
                  <span style={{ fontSize: "13px" }}>Your account has been temporarily suspended. Please reach out to administration.</span>
                </div>
              </div>
            </div>
          )}

          {error && <p className="workflow-alert workflow-error" role="alert">{error}</p>}
          {notice && <p className="workflow-alert workflow-success" role="status">{notice}</p>}
          {loading && <div className="workflow-loading">Loading your workspace…</div>}

          {!loading && activeTab === "overview" && (
            <>
              <section className="owner-dashboard-hero">
                <div className="owner-hero-copy">
                  <span className="eyebrow">CONSTRUCTGO / OWNER STUDIO</span>
                  <h1>Good work starts with a well-run fleet.</h1>
                  <p>Welcome back, {profile.first_name || profile.username}. Manage your listings, availability, and customer requests.</p>
                  <span className={`owner-verification-chip${profile.is_verified ? " is-verified" : ""}`}>
                    <span /> {profile.is_verified ? "Owner profile verified" : "Owner verification pending"}
                  </span>
                  <button className="button owner-hero-button" type="button" onClick={beginCreateVehicle}>
                    <span aria-hidden="true">＋</span> Add a vehicle
                  </button>
                </div>
                <div className="owner-hero-graphic" aria-hidden="true">
                  <span className="graphic-ring graphic-ring-one" />
                  <span className="graphic-ring graphic-ring-two" />
                  <span className="graphic-initials">CG</span>
                  <span className="graphic-caption">FLEET<br />CONTROL</span>
                </div>
              </section>

              <div className="owner-stats-grid">
                <article className="owner-stat-card">
                  <span className="owner-stat-icon" aria-hidden="true">▰</span>
                  <span className="owner-stat-label">My vehicles</span>
                  <strong>{stats.totalVehicles}</strong>
                  <small>Total equipment listings</small>
                </article>
                <article className="owner-stat-card">
                  <span className="owner-stat-icon" aria-hidden="true">✓</span>
                  <span className="owner-stat-label">Available now</span>
                  <strong>{stats.availableVehicles}</strong>
                  <small>Listings marked available</small>
                </article>
                <article className="owner-stat-card">
                  <span className="owner-stat-icon" aria-hidden="true">↗</span>
                  <span className="owner-stat-label">New requests</span>
                  <strong>{stats.pendingRequests}</strong>
                  <small>Awaiting your decision</small>
                </article>
                <article className="owner-stat-card">
                  <span className="owner-stat-icon" aria-hidden="true">₹</span>
                  <span className="owner-stat-label">Confirmed earnings</span>
                  <strong>{formatCurrency(stats.confirmedEarnings)}</strong>
                  <small>Owner-confirmed customer payments</small>
                </article>
              </div>

              <div className="owner-overview-grid">
                <section className="owner-panel owner-listing-panel">
                  <div className="owner-panel-heading">
                    <div><span className="eyebrow">FLEET SNAPSHOT</span><h2>Recent vehicles</h2></div>
                    <button className="owner-link-button" type="button" onClick={() => setActiveTab("vehicles")}>View all →</button>
                  </div>
                  {vehicles.length === 0 ? (
                    <div className="owner-panel-empty">
                      <span aria-hidden="true">＋</span>
                      <strong>Your fleet starts here</strong>
                      <p>Add your first vehicle listing to connect with local projects.</p>
                      <button className="button button-primary button-small" type="button" onClick={beginCreateVehicle}>Add vehicle</button>
                    </div>
                  ) : vehicles.slice(0, 3).map((vehicle) => (
                    <OwnerVehicleRow key={vehicle.id} vehicle={vehicle} onEdit={beginEditVehicle} onAvailability={handleAvailability} />
                  ))}
                </section>
                <section className="owner-panel owner-activity-panel">
                  <div className="owner-panel-heading">
                    <div><span className="eyebrow">LATEST ACTIVITY</span><h2>Booking requests</h2></div>
                    <button className="owner-link-button" type="button" onClick={() => setActiveTab("requests")}>View history →</button>
                  </div>
                  {bookings.length === 0 ? (
                    <div className="owner-panel-empty compact-empty">
                      <span aria-hidden="true">▤</span>
                      <strong>No booking requests yet</strong>
                      <p>Customer requests for your listed vehicles will appear here.</p>
                    </div>
                  ) : bookings.slice(0, 3).map((booking) => (
                    <OwnerBookingRow key={booking.id} booking={booking} onStatus={changeBookingStatus} onPaymentStatus={handlePaymentStatus} compact />
                  ))}
                </section>
              </div>
            </>
          )}

          {!loading && activeTab === "earnings" && (
            <section className="owner-panel owner-earnings-panel">
              <div className="owner-panel-heading">
                <div><span className="eyebrow">OWNER EARNINGS</span><h2>Fleet Earnings</h2></div>
                <span className="panel-count">{bookings.filter((b) => b.status === "COMPLETED" || b.payment_status === "CONFIRMED").length} revenue bookings</span>
              </div>
              <div className="owner-earnings-grid">
                <article><span>Confirmed earnings</span><strong>{formatCurrency(earningsSummary.confirmed_earnings)}</strong><small>Customer payments confirmed</small></article>
                <article><span>Awaiting owner confirmation</span><strong>{formatCurrency(stats.pendingPaymentReports)}</strong><small>Customer-reported payments</small></article>
                <article><span>Completed work estimate</span><strong>{formatCurrency(stats.completedWorkEstimate)}</strong><small>Based on rates and duration</small></article>
                <article><span>Completed jobs</span><strong>{stats.completedWork}</strong><small>Successfully delivered</small></article>
              </div>

              <div className="owner-bookings-earnings-section" style={{ marginTop: "24px" }}>
                <div className="owner-panel-heading">
                  <div><span className="eyebrow">REVENUE BREAKDOWN</span><h3>Earnings by Booking</h3></div>
                </div>
                {bookings.length === 0 ? (
                  <div className="owner-panel-empty compact-empty">
                    <span aria-hidden="true">₹</span>
                    <strong>No earnings recorded yet</strong>
                    <p>When customers book and pay for your equipment, earnings will appear here.</p>
                  </div>
                ) : (
                  <div className="owner-earnings-table-wrapper" style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "12px", fontSize: "14px" }}>
                      <thead>
                        <tr style={{ background: "#f8fafc", textAlign: "left", borderBottom: "2px solid #e2e8f0" }}>
                          <th style={{ padding: "12px 14px", fontWeight: "600", color: "#475569" }}>Booking ID</th>
                          <th style={{ padding: "12px 14px", fontWeight: "600", color: "#475569" }}>Vehicle</th>
                          <th style={{ padding: "12px 14px", fontWeight: "600", color: "#475569" }}>Customer</th>
                          <th style={{ padding: "12px 14px", fontWeight: "600", color: "#475569" }}>Work Date</th>
                          <th style={{ padding: "12px 14px", fontWeight: "600", color: "#475569" }}>Status</th>
                          <th style={{ padding: "12px 14px", fontWeight: "600", color: "#475569" }}>Payment</th>
                          <th style={{ padding: "12px 14px", fontWeight: "600", color: "#475569", textAlign: "right" }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.map((booking) => {
                          const pStatus = booking.payment?.status || booking.payment_status || (booking.status === "COMPLETED" ? "PENDING" : "UNPAID");
                          const isConfirmed = pStatus === "CONFIRMED";
                          const isSubmitted = pStatus === "SUBMITTED" || pStatus === "REPORTED";
                          const amount = booking.payment?.amount || booking.final_amount || booking.estimated_total || booking.estimated_amount || 0;

                          return (
                            <tr key={booking.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                              <td style={{ padding: "12px 14px", fontWeight: "600", color: "#0f172a" }}>#{booking.id}</td>
                              <td style={{ padding: "12px 14px", color: "#334155" }}>{booking.vehicle_name}</td>
                              <td style={{ padding: "12px 14px", color: "#64748b" }}>{booking.customer_name}</td>
                              <td style={{ padding: "12px 14px", color: "#64748b" }}>{formatDate(booking.work_date)}</td>
                              <td style={{ padding: "12px 14px" }}>
                                <span className={`booking-status-badge status-${booking.status.toLowerCase()}`}>
                                  {booking.status}
                                </span>
                              </td>
                              <td style={{ padding: "12px 14px" }}>
                                <span style={{
                                  display: "inline-block",
                                  padding: "4px 9px",
                                  borderRadius: "6px",
                                  fontSize: "12px",
                                  fontWeight: "700",
                                  background: isConfirmed ? "#DCFCE7" : isSubmitted ? "#FEF9C3" : "#F1F5F9",
                                  color: isConfirmed ? "#166534" : isSubmitted ? "#854D0E" : "#475569",
                                }}>
                                  {isConfirmed ? "✓ Paid & Confirmed" : isSubmitted ? "✓ Paid (Awaiting Review)" : "Payment Pending"}
                                </span>
                              </td>
                              <td style={{ padding: "12px 14px", textAlign: "right", fontWeight: "700", color: "#0f172a" }}>
                                {formatCurrency(amount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {!loading && activeTab === "vehicles" && (
            <section className="owner-panel">
              <div className="owner-panel-heading">
                <div><span className="eyebrow">YOUR FLEET</span><h2>Vehicle listings</h2></div>
                {!vehicleFormOpen && (
                  <button className="button button-primary button-small" type="button" onClick={beginCreateVehicle}>＋ Add vehicle</button>
                )}
              </div>
              {vehicleFormOpen && (
                <form className="owner-vehicle-form" onSubmit={handleVehicleSubmit}>
                  <div className="owner-form-heading">
                    <div><span className="eyebrow">{editingVehicle ? "UPDATE YOUR FLEET" : "NEW FLEET LISTING"}</span><h3>{editingVehicle ? "Edit vehicle" : "Add a vehicle"}</h3></div>
                    <button className="form-close" type="button" onClick={() => setVehicleFormOpen(false)} aria-label="Close form">×</button>
                  </div>
                  <div className="owner-form-grid">
                    <label>Vehicle name<input value={vehicleForm.name} onChange={(event) => setVehicleForm({ ...vehicleForm, name: event.target.value })} maxLength={100} required /></label>
                    <label>Category<select value={vehicleForm.category} onChange={(event) => setVehicleForm({ ...vehicleForm, category: event.target.value })}>{vehicleCategories.map((category) => <option key={category.id} value={category.value}>{category.name}</option>)}</select></label>
                    <label>Registration / RC No.<input value={vehicleForm.registration_number || ""} onChange={(event) => setVehicleForm({ ...vehicleForm, registration_number: event.target.value })} placeholder="e.g. MH-12-AB-1234" maxLength={30} /></label>
                    <label>Service location<input value={vehicleForm.location} onChange={(event) => setVehicleForm({ ...vehicleForm, location: event.target.value })} placeholder="City, district, or area" maxLength={200} required /></label>
                    <div className="owner-form-wide owner-location-card">
                      <div className="owner-location-card-header">
                        <div className="location-card-title">
                          <span className="location-pin-icon" aria-hidden="true">📍</span>
                          <div>
                            <strong>Current Fleet Location Access</strong>
                            <p>Automatically match with nearby customers within 50 km. No manual coordinates needed.</p>
                          </div>
                        </div>
                        <button
                          className="button button-outline button-small location-detect-btn"
                          type="button"
                          onClick={captureVehicleLocation}
                          disabled={vehicleLocationLoading}
                        >
                          {vehicleLocationLoading ? "Detecting GPS…" : vehicleForm.latitude ? "🔄 Update Current Location" : "📍 Detect Current Location"}
                        </button>
                      </div>
                      {vehicleForm.latitude && (
                        <div className="location-captured-badge">
                          <span className="location-check-icon">✓</span>
                          <span>Current device GPS attached for 50 km proximity matching</span>
                        </div>
                      )}
                    </div>
                    <label>Hourly price (₹)<input type="number" min="1" step="0.01" value={vehicleForm.hourly_rate} onChange={(event) => setVehicleForm({ ...vehicleForm, hourly_rate: event.target.value })} required /></label>
                    <label>Daily price (₹)<input type="number" min="1" step="0.01" value={vehicleForm.daily_rate} onChange={(event) => setVehicleForm({ ...vehicleForm, daily_rate: event.target.value })} placeholder="Optional" /></label>
                    <label className="owner-availability-control">
                      Listing availability
                      <select value={String(vehicleForm.available)} onChange={(event) => setVehicleForm({ ...vehicleForm, available: event.target.value === "true" })}>
                        <option value="true">Available for requests</option>
                        <option value="false">Temporarily unavailable</option>
                      </select>
                    </label>
                    <label className="owner-form-wide">Description<textarea value={vehicleForm.description} onChange={(event) => setVehicleForm({ ...vehicleForm, description: event.target.value })} rows="3" maxLength={3000} placeholder="Tell customers about the equipment, condition, and what it can do." /></label>
                    <label className="owner-file-field">
                      Vehicle photo <span>JPG, PNG, or WebP · up to 5 MB</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPhotoFile(event.target.files?.[0] || null)} />
                      {editingVehicle?.photo_url && !photoFile && <small>Current photo is set. Upload a new one to replace it.</small>}
                    </label>
                    <label className="owner-file-field">
                      Ownership document <span>PDF, DOC, or DOCX · up to 10 MB</span>
                      <input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => setDocumentFile(event.target.files?.[0] || null)} />
                      {editingVehicle?.has_document && !documentFile && (
                        <button type="button" className="owner-link-button" onClick={() => handleDocumentDownload(editingVehicle)}>
                          Download current private document
                        </button>
                      )}
                    </label>
                  </div>
                  {!editingVehicle && <p className="approval-hint">New listings are reviewed by an administrator before customers can see them.</p>}
                  <div className="owner-form-actions">
                    <button className="button button-outline" type="button" onClick={() => setVehicleFormOpen(false)}>Cancel</button>
                    <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : editingVehicle ? "Save changes" : "Submit listing"}</button>
                  </div>
                </form>
              )}
              {vehicles.length === 0 && !vehicleFormOpen ? (
                <div className="owner-panel-empty">
                  <span aria-hidden="true">＋</span>
                  <strong>No vehicles in your fleet yet</strong>
                  <p>List your equipment, set your rates, and define where you work.</p>
                  <button className="button button-primary button-small" type="button" onClick={beginCreateVehicle}>Add your first vehicle</button>
                </div>
              ) : (
                <div className="owner-vehicle-list">
                  {vehicles.map((vehicle) => (
                    <OwnerVehicleRow key={vehicle.id} vehicle={vehicle} onEdit={beginEditVehicle} onAvailability={handleAvailability} />
                  ))}
                </div>
              )}
            </section>
          )}

          {!loading && activeTab === "requests" && (
            <section className="owner-panel">
              <div className="owner-panel-heading">
                <div><span className="eyebrow">CUSTOMER SCHEDULE</span><h2>Booking history</h2></div>
                <span className="panel-count">{bookings.length} total</span>
              </div>
              {bookings.length === 0 ? (
                <div className="owner-panel-empty">
                  <span aria-hidden="true">▤</span><strong>No requests to show</strong>
                  <p>Booking requests will appear here when a customer requests your vehicle.</p>
                </div>
              ) : (
                <div className="owner-booking-list">
                  {bookings.map((booking) => <OwnerBookingRow key={booking.id} booking={booking} onStatus={changeBookingStatus} onPaymentStatus={handlePaymentStatus} />)}
                </div>
              )}
            </section>
          )}

          {!loading && activeTab === "profile" && (
            <section className="owner-panel owner-profile-panel">
              <div className="owner-panel-heading">
                <div><span className="eyebrow">YOUR BUSINESS IDENTITY</span><h2>Owner profile</h2></div>
                <span className={`role-pill${profile.is_verified ? " is-owner-verified" : ""}`}>
                  <span className="status-dot" /> {profile.is_verified ? "Verified owner" : "Verification pending"}
                </span>
              </div>
              <div className={`owner-verification-banner${profile.is_verified ? " is-verified" : ""}`}>
                <div>
                  <strong>{profile.is_verified ? "Your owner profile is verified" : "Your owner profile needs administrator verification"}</strong>
                  <p>Keep your contact and business details current. Upload ownership documents with each vehicle listing for review.</p>
                </div>
                <button className="owner-link-button" type="button" onClick={() => setActiveTab("vehicles")}>
                  Manage vehicle documents →
                </button>
              </div>
              <form className="owner-profile-form" onSubmit={handleProfileSubmit}>
                <div className="profile-identity">
                  <span className="profile-avatar">{(profile.first_name || profile.username).slice(0, 1).toUpperCase()}</span>
                  <div><strong>@{profile.username}</strong><span>Vehicle owner</span></div>
                </div>
                <div className="owner-form-grid">
                  <label>First name<input value={profileForm.first_name} onChange={(event) => setProfileForm({ ...profileForm, first_name: event.target.value })} maxLength={150} /></label>
                  <label>Last name<input value={profileForm.last_name} onChange={(event) => setProfileForm({ ...profileForm, last_name: event.target.value })} maxLength={150} /></label>
                  <label>Email<input type="email" value={profileForm.email} onChange={(event) => setProfileForm({ ...profileForm, email: event.target.value })} required /></label>
                  <label>Phone<input type="tel" value={profileForm.phone} onChange={(event) => setProfileForm({ ...profileForm, phone: event.target.value })} maxLength={30} placeholder="Contact number" /></label>
                  <label>Business name<input value={profileForm.business_name} onChange={(event) => setProfileForm({ ...profileForm, business_name: event.target.value })} maxLength={150} placeholder="Optional business name" /></label>
                  <label>Service area<input value={profileForm.service_area} onChange={(event) => setProfileForm({ ...profileForm, service_area: event.target.value })} maxLength={200} placeholder="Areas you cover" /></label>
                </div>
                <div className="owner-form-actions">
                  <button className="button button-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save profile"}</button>
                </div>
              </form>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

function OwnerVehicleRow({ vehicle, onEdit, onAvailability }) {
  return (
    <article className="owner-vehicle-row">
      {vehicle.photo_url ? (
        <img src={vehicle.photo_url} alt="" className="owner-vehicle-thumb" />
      ) : (
        <div className="owner-vehicle-thumb owner-thumb-placeholder">{vehicle.category}</div>
      )}
      <div className="owner-vehicle-info">
        <div className="owner-vehicle-title">
          <h3>{vehicle.name}</h3>
          <span className={`approval-status${vehicle.approved ? " is-approved" : vehicle.rejected ? " is-rejected" : " is-pending"}`} style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "3px 10px",
            borderRadius: "6px",
            fontSize: "12.5px",
            fontWeight: "700",
            background: vehicle.approved ? "#DCFCE7" : vehicle.rejected ? "#FEE2E2" : "#FEF3C7",
            color: vehicle.approved ? "#166534" : vehicle.rejected ? "#991B1B" : "#92400E",
            border: `1px solid ${vehicle.approved ? "#86EFAC" : vehicle.rejected ? "#FCA5A5" : "#FDE68A"}`,
          }}>
            {vehicle.approved ? "✓ Approved" : vehicle.rejected ? "✕ Rejected" : "⏳ Pending Document Verification"}
          </span>
        </div>
        {!vehicle.approved && !vehicle.rejected && (
          <small style={{ color: "#92400E", display: "block", margin: "4px 0" }}>
            Documents under review by administrator before listing is visible to customers.
          </small>
        )}
        {vehicle.rejected && vehicle.rejection_reason && (
          <small style={{ color: "#991B1B", display: "block", margin: "4px 0" }}>
            Rejection reason: {vehicle.rejection_reason}
          </small>
        )}
        <span className="owner-vehicle-meta">
          {vehicle.category} · {vehicle.location}
          {vehicle.registration_number ? ` · RC: ${vehicle.registration_number}` : ""}
        </span>
        <span className="owner-vehicle-price">
          {formatCurrency(vehicle.hourly_rate)} / hr <i>·</i> {formatCurrency(vehicle.daily_rate)} / day
          {vehicle.trip_rate ? <> <i>·</i> {formatCurrency(vehicle.trip_rate)} / trip</> : null}
        </span>
      </div>
      <div className="owner-vehicle-actions">
        <button type="button" className={`availability-toggle${vehicle.available ? " is-on" : ""}`} onClick={() => onAvailability(vehicle)}>
          <span /> {vehicle.available ? "Available" : "Unavailable"}
        </button>
        <button type="button" className="owner-edit-button" onClick={() => onEdit(vehicle)}>Edit listing</button>
      </div>
    </article>
  );
}

function OwnerBookingRow({ booking, onStatus, onPaymentStatus, compact = false }) {
  const actions = {
    PENDING: [
      ["ACCEPTED", "Accept request", "owner-action-accept"],
      ["REJECTED", "Decline", "owner-action-reject"],
    ],
    ACCEPTED: [["IN_PROGRESS", "Start work", "owner-action-accept"]],
    IN_PROGRESS: [["COMPLETED", "Mark completed", "owner-action-accept"]],
  }[booking.status] || [];

  return (
    <article className={`owner-booking-card${compact ? " is-compact" : ""}`}>
      {booking.vehicle_photo_url ? (
        <img src={booking.vehicle_photo_url} alt="" className="owner-booking-thumb" />
      ) : (
        <div className="owner-booking-thumb owner-thumb-placeholder">{booking.vehicle_category}</div>
      )}
      <div className="owner-booking-main">
        <div className="owner-booking-head">
          <div>
            <span className="owner-booking-id">REQUEST #{booking.id} · {booking.vehicle_name}</span>
            <h3>{booking.customer_name || booking.customer_email}</h3>
          </div>
          <span className={`booking-status status-${booking.status.toLowerCase()}`}>{booking.status.replace("_", " ")}</span>
        </div>
        <div className="owner-booking-details">
          <span><b>Work location</b>{booking.work_location}</span>
          {booking.work_latitude != null && booking.work_longitude != null && (
            <span>
              <b>Site pin</b>
              <a
                href={`https://www.openstreetmap.org/?mlat=${booking.work_latitude}&mlon=${booking.work_longitude}#map=16/${booking.work_latitude}/${booking.work_longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                View work-site map
              </a>
            </span>
          )}
          <span><b>Scheduled</b>{formatDate(booking.work_date)} · {booking.start_time}</span>
          <span><b>Duration</b>{booking.duration} {booking.rental_unit === "DAY" ? "day(s)" : "hour(s)"}</span>
          <span><b>Estimated amount</b>{formatCurrency(booking.estimated_total)}</span>
        </div>
        {!compact && (booking.status === "ACCEPTED" || booking.status === "IN_PROGRESS") && (
          <BookingLocationSharing
            bookingId={booking.id}
            status={booking.status}
            isOwner
            booking={booking}
          />
        )}
        {booking.payment && (
          <div className={`payment-record payment-${booking.payment.status.toLowerCase()}`}>
            <div>
              <strong>
                Customer payment
                {" · "}{formatCurrency(booking.payment.amount)}
              </strong>
              <span>{booking.payment.method_label}{booking.payment.reference ? ` · Ref: ${booking.payment.reference}` : ""}</span>
              {booking.payment.customer_note && <span>Customer note: {booking.payment.customer_note}</span>}
              {booking.payment.owner_note && <span>Your note: {booking.payment.owner_note}</span>}
            </div>
            <span className="payment-record-status">{booking.payment.status_label}</span>
            {booking.payment.status === "SUBMITTED" && (
              <div className="owner-booking-actions">
                <button className="owner-action-accept" type="button" onClick={() => onPaymentStatus(booking.payment, "CONFIRMED")}>
                  Confirm receipt
                </button>
                <button className="owner-action-reject" type="button" onClick={() => onPaymentStatus(booking.payment, "DISPUTED")}>Dispute payment</button>
              </div>
            )}
          </div>
        )}
        {!compact && booking.review && (
          <div className="owner-customer-review">
            <span>{"★".repeat(booking.review.rating)}{"☆".repeat(5 - booking.review.rating)}</span>
            {booking.review.comment && <p>{booking.review.comment}</p>}
          </div>
        )}
        {actions.length > 0 && (
          <div className="owner-booking-actions">
            {actions.map(([nextStatus, label, className]) => (
              <button key={nextStatus} className={className} type="button" onClick={() => onStatus(booking, nextStatus)}>{label}</button>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export default OwnerDashboard;
