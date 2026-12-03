import { useEffect, useState } from "react";
import AdminDashboard from "./pages/AdminDashboard";
import CustomerDashboard from "./pages/CustomerDashboard";
import Home from "./pages/Home";
import Login from "./pages/Login";
import OwnerDashboard from "./pages/OwnerDashboard";
import Register from "./pages/Register";
import AssistantChatbot from "./components/AssistantChatbot";
import NotificationBell from "./components/NotificationBell";
import { getProfile } from "./services/api";
import "./App.css";

const navigation = [
  { id: "home", label: "Home" },
  { id: "customer", label: "Customer Dashboard", customerOnly: true },
  { id: "owner", label: "Vehicle Dashboard", ownerOnly: true },
  { id: "admin", label: "Superuser", superuserOnly: true },
];

function App() {
  const [page, setPage] = useState("home");
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => Boolean(localStorage.getItem("access_token")),
  );
  const [userProfile, setUserProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(
    () => Boolean(localStorage.getItem("access_token")),
  );

  useEffect(() => {
    if (!localStorage.getItem("access_token")) return;
    getProfile()
      .then((profile) => {
        setUserProfile(profile);
        if (profile.is_superuser) setPage("admin");
        else if (profile.role === "OWNER") setPage("owner");
        else setPage("customer");
      })
      .catch(() => {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        setIsAuthenticated(false);
      })
      .finally(() => setProfileLoading(false));
  }, []);

  function handleAuthSuccess(profile) {
    setUserProfile(profile);
    setIsAuthenticated(true);
    setProfileLoading(false);
    setPage(profile.is_superuser ? "admin" : profile.role === "OWNER" ? "owner" : "customer");
  }

  function handleLogout() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    setIsAuthenticated(false);
    setUserProfile(null);
    setProfileLoading(false);
    setPage("home");
  }

  function navigateTo(page) {
    if (page === "home" && profileLoading) return;
    if (page === "home" && isAuthenticated && !userProfile?.is_superuser) {
      setPage(userProfile?.role === "OWNER" ? "owner" : "customer");
      return;
    }
    if (page === "register") {
      setPage("customer-register");
      return;
    }
    if (page === "login") {
      setPage("customer-login");
      return;
    }
    if (page === "customer") {
      if (userProfile?.is_superuser) {
        setPage("admin");
      } else if (userProfile?.role === "OWNER") {
        setPage("owner");
      } else {
        setPage(isAuthenticated ? "customer" : "customer-login");
      }
      return;
    }
    if (page === "owner") {
      setPage(isAuthenticated && userProfile?.role === "OWNER" ? "owner" : "owner-login");
      return;
    }
    setPage(page);
  }

  const isDashboardUser = isAuthenticated && (
    profileLoading
    || (!userProfile?.is_superuser
      && (userProfile?.role === "CUSTOMER" || userProfile?.role === "OWNER"))
  );

  function renderPage() {
    if (profileLoading) {
      return <div className="dashboard-startup-loading" role="status">Loading your workspace…</div>;
    }

    switch (page) {
      case "customer":
        return isAuthenticated && !userProfile?.is_superuser && userProfile?.role === "CUSTOMER" ? (
          <CustomerDashboard
            isAuthenticated={isAuthenticated}
            profile={userProfile}
            onRequireAuth={() => setPage("customer-login")}
          />
        ) : (
          <Login
            role="CUSTOMER"
            onSuccess={handleAuthSuccess}
            onRegister={(role) => setPage(role === "OWNER" ? "owner-register" : "customer-register")}
          />
        );
      case "owner":
        return isAuthenticated && userProfile?.role === "OWNER" ? (
          <OwnerDashboard
            key={userProfile.id}
            isAuthenticated={isAuthenticated}
            profile={userProfile}
          />
        ) : (
          <Login
            role="OWNER"
            onSuccess={handleAuthSuccess}
            onRegister={(role) => setPage(role === "OWNER" ? "owner-register" : "customer-register")}
          />
        );
      case "admin":
        return <AdminDashboard profile={userProfile} />;
      case "customer-login":
      case "owner-login":
        return (
          <Login
            key={page}
            role={page === "owner-login" ? "OWNER" : "CUSTOMER"}
            onSuccess={handleAuthSuccess}
            onRegister={(role) => setPage(role === "OWNER" ? "owner-register" : "customer-register")}
          />
        );
      case "customer-register":
      case "owner-register":
        return (
          <Register
            key={page}
            role={page === "owner-register" ? "OWNER" : "CUSTOMER"}
            onSuccess={handleAuthSuccess}
            onLogin={(role) => setPage(role === "OWNER" ? "owner-login" : "customer-login")}
          />
        );
      default:
        return <Home onNavigate={navigateTo} />;
    }
  }

  return (
    <div className={`app-shell${isDashboardUser ? " dashboard-shell" : ""}`}>
      <header className="site-header">
        <button
          className="brand"
          type="button"
          onClick={() => navigateTo("home")}
          aria-label={isDashboardUser ? "Open dashboard" : "ConstructGo home"}
        >
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>Construct<span className="brand-accent">Go</span></span>
        </button>

        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map((item) => (
            (!isDashboardUser || item.id !== "home") && (
            (!item.superuserOnly || userProfile?.is_superuser) && (
            (!item.customerOnly || (!userProfile?.is_superuser && userProfile?.role === "CUSTOMER")) && (
            (!item.ownerOnly || (!userProfile?.is_superuser && userProfile?.role === "OWNER")) && (
            <button
              className={`nav-link${page === item.id ? " is-active" : ""}`}
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === "admin" && !userProfile?.is_superuser) return;
                navigateTo(item.id);
              }}
              aria-current={page === item.id ? "page" : undefined}
            >
              {item.label}
            </button>
            )
            )
            )
            )
          ))}
        </nav>

        <div className="header-actions">
          {isAuthenticated ? (
            <>
              <NotificationBell />
              <button className="button button-quiet" type="button" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <button className="button button-quiet" type="button" onClick={() => setPage("customer-login")}>
                Login
              </button>
              <button className="button button-primary button-small" type="button" onClick={() => setPage("customer-register")}>
                Register
              </button>
            </>
          )}
        </div>
      </header>

      <main className="page-content">{renderPage()}</main>

      {isAuthenticated
        && !userProfile?.is_superuser
        && page === "customer"
        && userProfile?.role === "CUSTOMER"
        && <AssistantChatbot />}

      <footer className="site-footer">
        <span>© ConstructGo</span>
        <span>Building better projects, one booking at a time.</span>
      </footer>
    </div>
  );
}

export default App;
