import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createAdminCategory,
  deleteAdminCategory,
  downloadAdminVehicleDocument,
  getAdminBookings,
  getAdminCategories,
  getAdminOverview,
  getAdminPayments,
  getAdminReports,
  getAdminUsers,
  getAdminVehicles,
  updateAdminCategory,
  updateAdminReport,
  updateAdminUser,
  updateAdminVehicle,
} from "../services/adminApi";

const tabs = [
  ["overview", "Overview"],
  ["users", "Customers & owners"],
  ["listings", "Listings"],
  ["categories", "Categories"],
  ["bookings", "Bookings"],
  ["payments", "Payments"],
  ["reports", "Reports"],
  ["activity", "Activity"],
];

const workflowSteps = [
  { tab: "overview", label: "01", title: "Admin login", detail: "Secure access to the control center.", icon: "↪" },
  { tab: "users", label: "02", title: "Review registrations", detail: "Check customer and owner account details.", icon: "♙" },
  { tab: "listings", label: "03", title: "Verify vehicle details", detail: "Inspect listing information and ownership documents.", icon: "▣" },
  { tab: "listings", label: "04", title: "Approve or reject", detail: "Make approved equipment visible to customers.", icon: "✓" },
  { tab: "categories", label: "05", title: "Manage categories", detail: "Keep equipment categories and listings organized.", icon: "⚙" },
  { tab: "bookings", label: "06", title: "Monitor bookings", detail: "Track customer requests and booking status.", icon: "▤" },
  { tab: "reports", label: "07", title: "Handle complaints", detail: "Review reports and record resolutions.", icon: "!" },
  { tab: "activity", label: "08", title: "Review activity", detail: "Check platform events and recent changes.", icon: "▥" },
];

function formatDate(value) {
  return new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function AdminDashboard({ profile }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [reports, setReports] = useState([]);
  const [categoryName, setCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [verificationFilter, setVerificationFilter] = useState("ALL");
  const [listingFilter, setListingFilter] = useState("ALL");
  const [bookingFilter, setBookingFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadWorkspace = useCallback(async () => {
    try {
      const [
        overviewResult,
        userResults,
        vehicleResults,
        categoryResults,
        bookingResults,
        paymentResults,
        reportResults,
      ] = await Promise.all([
        getAdminOverview(),
        getAdminUsers(),
        getAdminVehicles(),
        getAdminCategories(),
        getAdminBookings(),
        getAdminPayments(),
        getAdminReports(),
      ]);
      setOverview(overviewResult);
      setUsers(userResults);
      setVehicles(vehicleResults);
      setCategories(categoryResults);
      setBookings(bookingResults);
      setPayments(paymentResults);
      setReports(reportResults);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "Could not load the admin workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(loadWorkspace, 0);
    return () => window.clearTimeout(timeout);
  }, [loadWorkspace]);

  const filteredUsers = useMemo(() => users.filter((user) => {
    const matchesRole = roleFilter === "ALL" || user.role === roleFilter;
    const matchesVerification = verificationFilter === "ALL"
      || (verificationFilter === "VERIFIED" && user.is_verified)
      || (verificationFilter === "UNVERIFIED" && !user.is_verified);
    const content = [
      user.username,
      user.first_name,
      user.last_name,
      user.email,
      user.business_name,
      user.phone,
    ].join(" ").toLowerCase();
    return matchesRole && matchesVerification && content.includes(search.trim().toLowerCase());
  }), [roleFilter, search, users, verificationFilter]);

  const filteredVehicles = useMemo(() => vehicles.filter((vehicle) => {
    if (listingFilter === "PENDING") return !vehicle.approved && !vehicle.rejected;
    if (listingFilter === "APPROVED") return vehicle.approved;
    if (listingFilter === "REJECTED") return vehicle.rejected;
    return true;
  }), [listingFilter, vehicles]);

  const filteredBookings = useMemo(() => (
    bookingFilter === "ALL"
      ? bookings
      : bookings.filter((booking) => booking.status === bookingFilter)
  ), [bookingFilter, bookings]);

  async function runAction(action, successMessage) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await action();
      await loadWorkspace();
      setNotice(successMessage);
    } catch (requestError) {
      setError(requestError.message || "The admin action could not be completed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCategorySubmit(event) {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) return;
    await runAction(
      async () => {
        await createAdminCategory({ name });
        setCategoryName("");
      },
      "Equipment category added.",
    );
  }

  async function handleCategoryRename(event, categoryId) {
    event.preventDefault();
    const name = editingCategoryName.trim();
    if (!name) return;
    await runAction(
      async () => {
        await updateAdminCategory(categoryId, { name });
        setEditingCategoryId(null);
        setEditingCategoryName("");
      },
      "Category name updated.",
    );
  }

  async function handleDocumentDownload(vehicleId) {
    try {
      setError("");
      const blob = await downloadAdminVehicleDocument(vehicleId);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `vehicle-${vehicleId}-document`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (requestError) {
      setError(requestError.message || "Could not download the listing document.");
    }
  }

  if (!profile?.is_superuser) {
    return (
      <section className="admin-access-denied">
        <span className="eyebrow">SUPERUSER ACCESS REQUIRED</span>
        <h1>This workspace is restricted.</h1>
        <p>Sign in with a Django superuser account to manage the ConstructGo platform.</p>
      </section>
    );
  }

  return (
    <div className="admin-workspace">
      <section className="admin-hero">
        <div>
          <span className="eyebrow"><span className="eyebrow-dot" /> CONSTRUCTGO / CONTROL CENTER</span>
          <h1>Platform oversight, made clear.</h1>
          <p>Review members, approve equipment, keep bookings moving, and handle reports.</p>
        </div>
        <div className="admin-hero-tools">
          <span className="admin-user-chip"><span>◆</span> {profile.username || "Superuser"}</span>
          <button className="button button-outline" type="button" onClick={() => { setLoading(true); setNotice(""); loadWorkspace(); }} disabled={saving || loading}>
            Refresh data
          </button>
        </div>
      </section>

      <nav className="admin-tabs" aria-label="Superuser management sections">
        {tabs.map(([tab, label]) => (
          <button
            className={`admin-tab${activeTab === tab ? " is-active" : ""}`}
            key={tab}
            type="button"
            onClick={() => {
              setActiveTab(tab);
              setError("");
              setNotice("");
            }}
          >
            {label}
            {tab === "reports" && overview?.open_reports > 0 && (
              <span className="admin-tab-count">{overview.open_reports}</span>
            )}
          </button>
        ))}
      </nav>

      {error && <p className="workflow-alert workflow-error" role="alert">{error}</p>}
      {notice && <p className="workflow-alert workflow-success" role="status">{notice}</p>}
      {loading && <div className="workflow-loading">Loading platform records…</div>}

      {!loading && activeTab === "overview" && overview && (
        <>
          <section className="admin-metrics">
            {[
              ["Customers", overview.customers, "Registered project teams", "♙"],
              ["Vehicle owners", overview.owners, "Equipment providers", "▰"],
              ["Pending listings", overview.pending_listings, "Awaiting approval", "◷"],
              ["Rejected listings", overview.rejected_listings, "Not visible to customers", "×"],
              ["Active bookings", overview.active_bookings, "In the booking pipeline", "▤"],
              ["Payments reported", overview.payments_reported, `${overview.payments_pending_confirmation} awaiting owner confirmation`, "₹"],
              ["Unverified accounts", overview.unverified_accounts, "Details need review", "✓"],
              ["Open reports", overview.open_reports, "Need administrator action", "!"],
            ].map(([label, value, caption, icon]) => (
              <article className="admin-metric-card" key={label}>
                <span className="admin-metric-icon" aria-hidden="true">{icon}</span>
                <span className="admin-metric-label">{label}</span>
                <strong>{value}</strong>
                <small>{caption}</small>
              </article>
            ))}
          </section>
          <section className="admin-workflow-board" aria-labelledby="admin-workflow-title">
            <div className="admin-workflow-heading">
              <div><span className="eyebrow">ADMIN PROJECT FLOW</span><h2 id="admin-workflow-title">Monitor, verify, and manage ConstructGo.</h2></div>
              <span>08 steps</span>
            </div>
            <div className="admin-workflow-grid">
              {workflowSteps.map((step) => (
                <button
                  className={`admin-workflow-step workflow-step-${step.label}`}
                  key={step.label}
                  type="button"
                  onClick={() => setActiveTab(step.tab)}
                  aria-label={`${step.title}: ${step.detail}`}
                >
                  <span className="admin-workflow-number">{step.label}</span>
                  <span className="admin-workflow-icon" aria-hidden="true">{step.icon}</span>
                  <strong>{step.title}</strong>
                  <small>{step.detail}</small>
                  <span className="admin-workflow-arrow" aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          </section>
          <div className="admin-panel">
            <div className="admin-panel-heading">
              <div><span className="eyebrow">PLATFORM PULSE</span><h2>Latest activity</h2></div>
              <button className="owner-link-button" type="button" onClick={() => setActiveTab("activity")}>Review activity →</button>
            </div>
            <ActivityList activities={overview.recent_activity.slice(0, 8)} />
          </div>
        </>
      )}

      {!loading && activeTab === "users" && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><span className="eyebrow">MEMBER DIRECTORY</span><h2>Customer & owner accounts</h2></div>
            <span className="admin-panel-count">{filteredUsers.length} accounts</span>
          </div>
          <div className="admin-filters">
            <input aria-label="Search users" placeholder="Search name, email or business" value={search} onChange={(event) => setSearch(event.target.value)} />
            <select aria-label="Filter by account type" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
              <option value="ALL">All accounts</option>
              <option value="CUSTOMER">Customers</option>
              <option value="OWNER">Vehicle owners</option>
            </select>
            <select aria-label="Filter by verification" value={verificationFilter} onChange={(event) => setVerificationFilter(event.target.value)}>
              <option value="ALL">All verification statuses</option>
              <option value="UNVERIFIED">Needs verification</option>
              <option value="VERIFIED">Verified</option>
            </select>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Member</th><th>Account</th><th>Contact & profile</th><th>Activity</th><th>Verification</th><th>Access</th></tr></thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td><strong>{user.first_name || user.last_name ? `${user.first_name} ${user.last_name}`.trim() : user.username}</strong><small>@{user.username} · joined {formatDate(user.date_joined)}</small></td>
                    <td><span className={`admin-role-badge role-${user.role.toLowerCase()}`}>{user.role === "OWNER" ? "Vehicle owner" : "Customer"}</span></td>
                    <td><span>{user.email || "No email"}</span><small>{user.phone || "No phone"}{user.business_name ? ` · ${user.business_name}` : ""}{user.service_area ? ` · ${user.service_area}` : ""}</small></td>
                    <td><span>{user.vehicle_count} listings</span><small>{user.booking_count} customer bookings</small></td>
                    <td>
                      {user.role === "OWNER" ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                          <span className={`admin-status-pill${user.verification_status === "APPROVED" || user.is_verified ? " is-good" : user.verification_status === "REJECTED" ? " is-rejected" : " is-pending"}`}>
                            {user.verification_status || (user.is_verified ? "APPROVED" : "PENDING")}
                          </span>
                          <div style={{ display: "flex", gap: "4px" }}>
                            {(!user.is_verified || user.verification_status !== "APPROVED") && (
                              <button
                                className="admin-state-button is-good"
                                type="button"
                                disabled={saving}
                                onClick={() => runAction(() => updateAdminUser(user.id, { is_verified: true, verification_status: "APPROVED" }), "Owner approved.")}
                              >
                                Approve
                              </button>
                            )}
                            {user.verification_status !== "REJECTED" && (
                              <button
                                className="admin-state-button is-warning"
                                type="button"
                                disabled={saving}
                                onClick={() => {
                                  const reason = window.prompt("Rejection reason for this owner account:");
                                  if (reason) {
                                    runAction(() => updateAdminUser(user.id, { is_verified: false, verification_status: "REJECTED", rejection_reason: reason }), "Owner rejected.");
                                  }
                                }}
                              >
                                Reject
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <button className={`admin-state-button${user.is_verified ? " is-good" : ""}`} type="button" disabled={saving} onClick={() => runAction(() => updateAdminUser(user.id, { is_verified: !user.is_verified }), user.is_verified ? "Account verification removed." : "Account verified.")}>
                          {user.is_verified ? "✓ Verified" : "Verify details"}
                        </button>
                      )}
                    </td>
                    <td><button className={`admin-state-button${user.is_active ? "" : " is-warning"}`} type="button" disabled={saving} onClick={() => runAction(() => updateAdminUser(user.id, { is_active: !user.is_active }), user.is_active ? "Account access suspended." : "Account access restored.")}>{user.is_active ? "Active" : "Suspended"}</button></td>
                  </tr>
                ))}
                {filteredUsers.length === 0 && <tr><td colSpan="6" className="admin-empty-cell">No accounts match your search.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!loading && activeTab === "listings" && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><span className="eyebrow">EQUIPMENT MODERATION</span><h2>Listing review</h2></div>
            <span className="admin-panel-count">{filteredVehicles.length} listings</span>
          </div>
          <div className="admin-listing-filters" aria-label="Filter vehicle listings">
            {[
              ["ALL", "All listings"],
              ["PENDING", "Needs review"],
              ["APPROVED", "Approved"],
              ["REJECTED", "Rejected"],
            ].map(([value, label]) => (
              <button
                className={`admin-listing-filter${listingFilter === value ? " is-active" : ""}`}
                key={value}
                type="button"
                aria-pressed={listingFilter === value}
                onClick={() => setListingFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="admin-listing-grid">
            {filteredVehicles.map((vehicle) => (
              <article className="admin-listing-card" key={vehicle.id}>
                {vehicle.photo_url ? <img src={vehicle.photo_url} alt="" /> : <div className="admin-listing-placeholder">▰</div>}
                <div className="admin-listing-content">
                  <div className="admin-listing-title"><span className={`admin-status-pill${vehicle.rejected ? " is-rejected" : vehicle.approved ? " is-good" : " is-pending"}`}>{vehicle.rejected ? "Rejected" : vehicle.approved ? "Approved" : "Needs review"}</span><strong>{vehicle.category}</strong></div>
                  <h3>{vehicle.name}</h3>
                  <p>{vehicle.owner_name} · {vehicle.owner_email}</p>
                  <p>{vehicle.location} · ₹{vehicle.hourly_rate}/hour</p>
                  <details className="admin-listing-details">
                    <summary>Review vehicle details</summary>
                    <p>{vehicle.description || "No description provided."}</p>
                    <dl>
                      <div><dt>Daily rate</dt><dd>₹{vehicle.daily_rate}</dd></div>
                      <div><dt>Owner verified</dt><dd>{vehicle.owner_verified ? "Yes" : "No"}</dd></div>
                      <div><dt>Ownership document</dt><dd>{vehicle.has_document ? "Submitted" : "Not submitted"}</dd></div>
                      <div><dt>Listing availability</dt><dd>{vehicle.available ? "Available" : "Unavailable"}</dd></div>
                    </dl>
                  </details>
                  <div className="admin-card-actions">
                    {vehicle.has_document && (
                      <button
                        className="button button-outline button-small"
                        type="button"
                        style={{ borderColor: "#2563EB", color: "#1D4ED8", fontWeight: 600 }}
                        disabled={saving}
                        onClick={() => handleDocumentDownload(vehicle.id)}
                      >
                        📄 Download & Verify Document ↓
                      </button>
                    )}
                    <button
                      className="button button-primary button-small"
                      type="button"
                      disabled={saving || vehicle.approved || !vehicle.owner_verified}
                      title={!vehicle.owner_verified ? "Verify the owner account before approving listings." : undefined}
                      onClick={() => runAction(() => updateAdminVehicle(vehicle.id, { approved: true }), "Listing approved and visible to customers.")}
                    >
                      {vehicle.approved ? "✓ Approved" : "✓ Approve Vehicle"}
                    </button>
                    {!vehicle.owner_verified && <span className="admin-verification-note">Verify owner first</span>}
                    <button
                      className="button button-outline button-small"
                      type="button"
                      disabled={saving || !vehicle.approved}
                      onClick={() => runAction(() => updateAdminVehicle(vehicle.id, { approved: false }), "Listing removed from public search.")}
                    >
                      Unpublish
                    </button>
                    <button
                      className="button button-outline button-small"
                      type="button"
                      disabled={saving || vehicle.rejected}
                      style={{ color: "#DC2626" }}
                      onClick={() => {
                        const reason = window.prompt("Reason for vehicle rejection (optional):") || "";
                        runAction(() => updateAdminVehicle(vehicle.id, { rejected: true, rejection_reason: reason }), "Listing rejected and owner notified.");
                      }}
                    >
                      ✕ Reject Vehicle
                    </button>
                    {vehicle.rejected && (
                      <button className="owner-link-button" type="button" disabled={saving} onClick={() => runAction(() => updateAdminVehicle(vehicle.id, { rejected: false }), "Listing returned to review.")}>
                        Reopen review
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
            {filteredVehicles.length === 0 && <div className="admin-empty-state">No listings match this review status.</div>}
          </div>
        </section>
      )}

      {!loading && activeTab === "categories" && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><span className="eyebrow">EQUIPMENT CATALOG</span><h2>Manage listing categories</h2></div>
          </div>
          <form className="admin-category-form" onSubmit={handleCategorySubmit}>
            <label htmlFor="admin-category-name">Add a category</label>
            <div><input id="admin-category-name" maxLength="80" placeholder="e.g. Concrete mixer" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} required /><button className="button button-primary" type="submit" disabled={saving}>Add category</button></div>
          </form>
          <div className="admin-category-grid">
            {categories.map((category) => (
              <article className={`admin-category-card${category.is_active ? "" : " is-inactive"}`} key={category.id}>
                <div><span className="admin-category-icon">▰</span><h3>{category.name}</h3><code>{category.value}</code></div>
                <p>{category.vehicle_count} listings use this category</p>
                {editingCategoryId === category.id ? (
                  <form className="admin-category-rename-form" onSubmit={(event) => handleCategoryRename(event, category.id)}>
                    <input aria-label={`New name for ${category.name}`} maxLength="80" value={editingCategoryName} onChange={(event) => setEditingCategoryName(event.target.value)} required />
                    <button className="button button-primary button-small" type="submit" disabled={saving}>Save name</button>
                    <button className="owner-link-button" type="button" onClick={() => { setEditingCategoryId(null); setEditingCategoryName(""); }}>Cancel</button>
                  </form>
                ) : (
                  <button className="owner-link-button" type="button" disabled={saving} onClick={() => { setEditingCategoryId(category.id); setEditingCategoryName(category.name); }}>Rename category</button>
                )}
                <button className="admin-state-button" type="button" disabled={saving} onClick={() => runAction(() => updateAdminCategory(category.id, { is_active: !category.is_active }), category.is_active ? "Category hidden from new listings." : "Category restored to the catalog.")}>{category.is_active ? "Active · deactivate" : "Inactive · activate"}</button>
                {category.vehicle_count === 0 && <button className="admin-delete-button" type="button" disabled={saving} onClick={() => runAction(() => deleteAdminCategory(category.id), "Unused category deleted.")}>Delete unused category</button>}
              </article>
            ))}
          </div>
        </section>
      )}

      {!loading && activeTab === "bookings" && (
        <section className="admin-panel">
          <div className="admin-panel-heading"><div><span className="eyebrow">TRANSACTION MONITOR</span><h2>Platform bookings</h2></div><span className="admin-panel-count">{bookings.length} records</span></div>
          <div className="admin-booking-filter">
            <label htmlFor="admin-booking-status">Filter booking status</label>
            <select id="admin-booking-status" value={bookingFilter} onChange={(event) => setBookingFilter(event.target.value)}>
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <span>{filteredBookings.length} shown</span>
          </div>
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Booking</th><th>Customer</th><th>Vehicle & owner</th><th>Schedule</th><th>Location</th><th>Status</th></tr></thead><tbody>
            {filteredBookings.map((booking) => <tr key={booking.id}><td><strong>#{booking.id}</strong><small>Created {formatDate(booking.created_at)}</small></td><td>{booking.customer_name}<small>{booking.customer_email}</small></td><td>{booking.vehicle_name}<small>{booking.owner_name}</small></td><td>{booking.work_date}<small>{booking.start_time} · {booking.duration} {booking.rental_unit === "DAY" ? "day(s)" : "hour(s)"}</small></td><td>{booking.work_location}</td><td><span className={`admin-status-pill status-${booking.status.toLowerCase()}`}>{booking.status.replaceAll("_", " ")}</span></td></tr>)}
            {filteredBookings.length === 0 && <tr><td colSpan="6" className="admin-empty-cell">{bookings.length ? "No bookings match this status." : "No bookings recorded yet."}</td></tr>}
          </tbody></table></div>
        </section>
      )}

      {!loading && activeTab === "reports" && (
        <section className="admin-panel">
          <div className="admin-panel-heading"><div><span className="eyebrow">TRUST & SUPPORT</span><h2>Complaints and reports</h2></div><span className="admin-panel-count">{reports.filter((report) => report.status !== "RESOLVED").length} need attention</span></div>
          <div className="admin-report-list">
            {reports.map((report) => (
              <article className="admin-report-card" key={report.id}>
                <div className="admin-report-topline"><span className={`admin-status-pill status-${report.status.toLowerCase()}`}>{report.status.replaceAll("_", " ")}</span><small>{formatDate(report.created_at)}</small></div>
                <h3>{report.subject}</h3><p>{report.description}</p>
                <div className="admin-report-meta"><span>From <strong>{report.reporter}</strong> · {report.reporter_role.toLowerCase()}</span><span>{report.reporter_email}{report.booking ? ` · booking #${report.booking}` : ""}</span></div>
                <div className="admin-card-actions">
                  {report.status !== "IN_REVIEW" && <button className="button button-outline button-small" type="button" disabled={saving} onClick={() => runAction(() => updateAdminReport(report.id, { status: "IN_REVIEW" }), "Report moved to review.")}>Mark in review</button>}
                  {report.status !== "RESOLVED" && <button className="button button-primary button-small" type="button" disabled={saving} onClick={() => runAction(() => updateAdminReport(report.id, { status: "RESOLVED" }), "Report marked resolved.")}>Resolve report</button>}
                </div>
              </article>
            ))}
            {reports.length === 0 && <div className="admin-empty-state">There are no submitted complaints or reports.</div>}
          </div>
        </section>
      )}

      {!loading && activeTab === "payments" && (
        <section className="admin-panel">
          <div className="admin-panel-heading">
            <div><span className="eyebrow">PAYMENT OVERSIGHT</span><h2>Customer-to-owner payments</h2></div>
            <span className="admin-panel-count">{payments.length} payment records</span>
          </div>
          <p className="admin-payment-disclaimer">Payments are made directly between customers and vehicle owners. ConstructGo records and monitors the details but does not collect or process funds.</p>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Payment</th><th>Booking & work</th><th>Customer</th><th>Vehicle owner</th><th>Amount & method</th><th>Reference / notes</th><th>Receipt status</th></tr></thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id}>
                    <td><strong>#{payment.id}</strong><small>Reported {formatDate(payment.reported_at)}</small></td>
                    <td>Booking #{payment.booking_id}<small>{payment.vehicle} · {payment.work_date}</small></td>
                    <td>{payment.customer}<small>{payment.customer_email}</small></td>
                    <td>{payment.owner}<small>{payment.owner_email}</small></td>
                    <td><strong>₹{Number(payment.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong><small>{payment.method_label}</small></td>
                    <td>{payment.reference || "No reference"}<small>{payment.customer_note || payment.owner_note || "No notes"}</small></td>
                    <td><span className={`admin-status-pill payment-${payment.status.toLowerCase()}`}>{payment.status_label}</span>{payment.owner_note && <small>{payment.owner_note}</small>}</td>
                  </tr>
                ))}
                {payments.length === 0 && <tr><td colSpan="7" className="admin-empty-cell">No completed-work payments have been reported.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!loading && activeTab === "activity" && (
        <section className="admin-panel">
          <div className="admin-panel-heading"><div><span className="eyebrow">AUDIT SNAPSHOT</span><h2>Recent platform activity</h2></div><span className="admin-panel-count">{overview?.recent_activity.length || 0} events</span></div>
          <ActivityList activities={overview?.recent_activity || []} />
        </section>
      )}
    </div>
  );
}

function ActivityList({ activities }) {
  if (!activities.length) return <div className="admin-empty-state">New account, listing, booking, and report activity will appear here.</div>;
  return (
    <div className="admin-activity-list">
      {activities.map((activity) => (
        <article className="admin-activity-item" key={activity.id}>
          <span className={`admin-activity-icon activity-${activity.type}`} aria-hidden="true">{activity.type === "account" ? "♙" : activity.type === "listing" ? "▰" : activity.type === "booking" ? "▤" : "!"}</span>
          <div><strong>{activity.title}</strong><span>{activity.detail}</span></div>
          <time dateTime={activity.created_at}>{formatDate(activity.created_at)}</time>
        </article>
      ))}
    </div>
  );
}

export default AdminDashboard;
