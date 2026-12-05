import { useCallback, useEffect, useRef, useState } from "react";
import ServiceCard from "./ServiceCard";
import "./App.css";
import "./ProviderDashboard.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const TOKEN_KEY = "servicehub_token";

const emptyServiceForm = {
  title: "",
  category: "",
  description: "",
  price: "",
};

const emptyBookingForm = {
  scheduledAt: "",
  address: "",
  notes: "",
};

const serviceSuggestions = [
  {
    title: "AC Repair",
    category: "Home Services",
    description: "Air conditioner inspection, troubleshooting, and repair.",
    price: "1000",
  },
  {
    title: "Home Plumbing Repair",
    category: "Plumbing",
    description: "Leak repairs, tap replacement, and plumbing maintenance.",
    price: "500",
  },
  {
    title: "Electrical Installation",
    category: "Electrical",
    description: "Electrical repairs and household electrical installations.",
    price: "800",
  },
  {
    title: "Home Deep Cleaning",
    category: "Cleaning",
    description: "Deep cleaning for kitchens, bathrooms, and living spaces.",
    price: "1200",
  },
  {
    title: "General Home Maintenance",
    category: "Home Services",
    description: "General household maintenance and minor repairs.",
    price: "700",
  },
];

async function readJson(response) {
  return response.json().catch(() => ({}));
}

function getApiMessage(result, fallback) {
  return result?.message || result?.error || fallback;
}

function getUserFromResponse(result) {
  return result?.user || result?.data?.user || result?.data || null;
}

function getListFromResponse(result) {
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.bookings)) return result.bookings;
  if (Array.isArray(result?.data?.bookings)) return result.data.bookings;
  return [];
}

function formatDate(value) {
  if (!value) return "Not specified";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not specified"
    : date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function getStatusClass(status) {
  const allowed = [
    "pending",
    "accepted",
    "rejected",
    "cancelled",
    "completed",
  ];

  const normalized = String(status || "").toLowerCase();
  return allowed.includes(normalized) ? normalized : "unknown";
}

function getId(value) {
  if (value && typeof value === "object") {
    return String(value._id || value.id || "");
  }

  return String(value || "");
}

function getMinimumDateTime() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function App() {
  const [services, setServices] = useState([]);
  const [serviceForm, setServiceForm] = useState(emptyServiceForm);
  const [editingId, setEditingId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [authMode, setAuthMode] = useState("login");
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerRole, setRegisterRole] = useState("customer");

  const [token, setToken] = useState(
    () => localStorage.getItem(TOKEN_KEY) || ""
  );
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [selectedService, setSelectedService] = useState(null);
  const [bookingForm, setBookingForm] = useState(emptyBookingForm);
  const [bookings, setBookings] = useState([]);
  const [providerTab, setProviderTab] = useState("overview");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSaving, setBookingSaving] = useState(false);
  const [bookingRefreshLoading, setBookingRefreshLoading] = useState(false);
  const [bookingActionId, setBookingActionId] = useState(null);

  const [availableProviders, setAvailableProviders] = useState([]);
  const [selectedProviderId, setSelectedProviderId] = useState("");
  const [providersLoading, setProvidersLoading] = useState(false);

  const [bookingSearchTerm, setBookingSearchTerm] = useState("");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all");

  const bookingSubmitLock = useRef(false);
  const bookingActionLocks = useRef(new Set());
  const bookingRefreshLock = useRef(false);

  const canManageServices =
    Boolean(user) && ["provider", "admin"].includes(user.role);

  const canBook = user?.role === "customer";
  const canCreateService = user?.role === "provider";

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/services`);
      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(getApiMessage(result, "Failed to load services."));
      }

      setServices(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setError(err.message || "Unable to connect to the services API.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBookings = useCallback(async (authToken, role) => {
    if (!authToken || !["customer", "provider"].includes(role)) {
      setBookings([]);
      return;
    }

    setBookingLoading(true);

    try {
      const endpoint =
        role === "customer"
          ? `${API_URL}/bookings/mine`
          : `${API_URL}/bookings/provider`;

      const response = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${authToken}` },
      });

      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(getApiMessage(result, "Unable to load bookings."));
      }

      setBookings(getListFromResponse(result));
    } catch (err) {
      setError(err.message || "Unable to load bookings.");
    } finally {
      setBookingLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      const savedToken = localStorage.getItem(TOKEN_KEY);

      if (!savedToken) {
        setToken("");
        setUser(null);
        setAuthReady(true);
        return;
      }

      setToken(savedToken);

      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${savedToken}` },
        });

        const result = await readJson(response);

        if (!response.ok) {
          throw new Error("Your session has expired. Please log in again.");
        }

        const restoredUser = getUserFromResponse(result);

        if (!restoredUser?.role) {
          throw new Error("Could not validate your session.");
        }

        if (!cancelled) setUser(restoredUser);
      } catch (err) {
        localStorage.removeItem(TOKEN_KEY);

        if (!cancelled) {
          setToken("");
          setUser(null);
          setError(err.message || "Please log in again.");
        }
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  useEffect(() => {
    if (authReady && token && user) {
      loadBookings(token, user.role);
    }
  }, [authReady, token, user, loadBookings]);

  useEffect(() => {
    let cancelled = false;

    async function loadAvailableProviders() {
      if (!selectedService || !token || !canBook) {
        setAvailableProviders([]);
        setSelectedProviderId("");
        setProvidersLoading(false);
        return;
      }

      setProvidersLoading(true);
      setAvailableProviders([]);
      setSelectedProviderId("");
      setError("");

      try {
        const response = await fetch(
          `${API_URL}/bookings/providers?serviceId=${encodeURIComponent(
            selectedService._id
          )}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const result = await readJson(response);

        if (!response.ok) {
          throw new Error(
            getApiMessage(result, "Unable to load service providers.")
          );
        }

        const providers = Array.isArray(result.providers)
          ? result.providers
          : Array.isArray(result.data)
            ? result.data
            : [];

        if (!cancelled) setAvailableProviders(providers);
      } catch (err) {
        if (!cancelled) {
          setAvailableProviders([]);
          setError(err.message || "Unable to load service providers.");
        }
      } finally {
        if (!cancelled) setProvidersLoading(false);
      }
    }

    loadAvailableProviders();

    return () => {
      cancelled = true;
    };
  }, [selectedService, token, canBook]);

  async function handleLogin(event) {
    event.preventDefault();
    setAuthLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(getApiMessage(result, "Login failed."));
      }

      if (!result.token) {
        throw new Error("The login response did not include a token.");
      }

      const loggedInUser = getUserFromResponse(result);

      if (!loggedInUser?.role) {
        throw new Error("The login response did not include user details.");
      }

      localStorage.setItem(TOKEN_KEY, result.token);
      setToken(result.token);
      setUser(loggedInUser);
      setEmail("");
      setPassword("");
      setBookings([]);
      setSelectedService(null);
      setBookingForm(emptyBookingForm);
      setAvailableProviders([]);
      setSelectedProviderId("");
      setProviderTab("overview");

      setMessage(`Welcome, ${loggedInUser.name || loggedInUser.email}!`);
    } catch (err) {
      setError(err.message || "Unable to log in.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    const name = registerName.trim();
    const emailAddress = registerEmail.trim();
    const passwordBytes = new TextEncoder().encode(registerPassword).length;

    if (name.length < 2 || name.length > 80) {
      setError("Name must be between 2 and 80 characters.");
      return;
    }

    if (passwordBytes < 8 || passwordBytes > 72) {
      setError("Password must contain between 8 and 72 UTF-8 bytes.");
      return;
    }

    if (!["customer", "provider"].includes(registerRole)) {
      setError("Please select a valid account type.");
      return;
    }

    setAuthLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email: emailAddress,
          password: registerPassword,
          role: registerRole,
        }),
      });

      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(
          getApiMessage(result, "Unable to create your account.")
        );
      }

      const registeredUser = getUserFromResponse(result);

      if (!result.token || !registeredUser?.role) {
        throw new Error(
          "Registration response is missing the login token or user details."
        );
      }

      localStorage.setItem(TOKEN_KEY, result.token);
      setToken(result.token);
      setUser(registeredUser);
      setEmail("");
      setPassword("");
      setRegisterName("");
      setRegisterEmail("");
      setRegisterPassword("");
      setRegisterRole("customer");
      setSelectedService(null);
      setBookingForm(emptyBookingForm);
      setAvailableProviders([]);
      setSelectedProviderId("");
      setBookings([]);
      setProviderTab("overview");
      setBookingSearchTerm("");
      setBookingStatusFilter("all");

      setMessage(
        `Account created successfully. Welcome, ${
          registeredUser.name || registeredUser.email
        }!`
      );
    } catch (err) {
      setError(err.message || "Unable to create your account.");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setUser(null);
    setBookings([]);
    setSelectedService(null);
    setBookingForm(emptyBookingForm);
    setAvailableProviders([]);
    setSelectedProviderId("");
    setProvidersLoading(false);
    setEditingId(null);
    setServiceForm(emptyServiceForm);
    setProviderTab("overview");
    setBookingSearchTerm("");
    setBookingStatusFilter("all");
    setMessage("You have logged out.");
    setError("");
  }

  function handleServiceChange(event) {
    const { name, value } = event.target;
    setServiceForm((previous) => ({ ...previous, [name]: value }));
  }

  function handleUseSuggestion(suggestion) {
    if (!canCreateService) {
      setError("Only service providers can add new services.");
      return;
    }

    setEditingId(null);
    setServiceForm({
      title: suggestion.title,
      category: suggestion.category,
      description: suggestion.description,
      price: suggestion.price,
    });
    setError("");
    setMessage("Suggestion selected. Review the details and add your service.");

    window.setTimeout(() => {
      document.getElementById("service-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }

  async function handleServiceSubmit(event) {
    event.preventDefault();

    if (!token || !canManageServices) {
      setError("Log in as a provider or admin to manage services.");
      return;
    }

    const title = serviceForm.title.trim();
    const category = serviceForm.category.trim();
    const description = serviceForm.description.trim();
    const price = Number(serviceForm.price);

    if (title.length < 3 || title.length > 100) {
      setError("Service title must be between 3 and 100 characters.");
      return;
    }

    if (category.length < 2 || category.length > 50) {
      setError("Category must be between 2 and 50 characters.");
      return;
    }

    if (description.length < 10 || description.length > 2000) {
      setError("Description must be between 10 and 2,000 characters.");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setError("Please enter a valid non-negative price.");
      return;
    }

    const isEditing = Boolean(editingId);

    if (!isEditing && !canCreateService) {
      setError("Only service providers can create new services.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const url = isEditing
      ? `${API_URL}/services/${editingId}`
      : `${API_URL}/services`;

    try {
      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          category,
          description,
          price,
        }),
      });

      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(getApiMessage(result, "Unable to save service."));
      }

      setMessage(
        getApiMessage(result, isEditing ? "Service updated." : "Service added.")
      );
      setServiceForm(emptyServiceForm);
      setEditingId(null);
      await loadServices();
    } catch (err) {
      setError(err.message || "Unable to save service.");
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(service) {
    if (!canManageServices) {
      setError("Log in as a provider or admin to edit services.");
      return;
    }

    setEditingId(service._id);
    setServiceForm({
      title: service.title || "",
      category: service.category || "",
      description: service.description || "",
      price: String(service.price ?? ""),
    });
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(id) {
    if (!token || !canManageServices) {
      setError("Log in as a provider or admin to delete services.");
      return;
    }

    if (!window.confirm("Are you sure you want to delete this service?")) {
      return;
    }

    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/services/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(getApiMessage(result, "Unable to delete service."));
      }

      if (editingId === id) {
        setEditingId(null);
        setServiceForm(emptyServiceForm);
      }

      setMessage(getApiMessage(result, "Service deleted."));
      await loadServices();
    } catch (err) {
      setError(err.message || "Unable to delete service.");
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setServiceForm(emptyServiceForm);
    setError("");
    setMessage("");
  }

  function handleBook(service) {
    if (!canBook) {
      setError("Please log in as a customer to book a service.");
      return;
    }

    setSelectedService(service);
    setBookingForm(emptyBookingForm);
    setAvailableProviders([]);
    setSelectedProviderId("");
    setError("");
    setMessage("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleBookingChange(event) {
    const { name, value } = event.target;
    setBookingForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleBookingSubmit(event) {
    event.preventDefault();

    if (bookingSubmitLock.current) return;

    if (!token || !canBook || !selectedService) {
      setError("Please log in as a customer to book a service.");
      return;
    }

    if (providersLoading) {
      setError("Please wait while available providers are loading.");
      return;
    }

    const chosenProvider = availableProviders.find(
      (provider) =>
        getId(provider.providerId || provider._id || provider.id) ===
        selectedProviderId
    );

    if (!selectedProviderId || !chosenProvider) {
      setError("Please select a service provider before confirming.");
      return;
    }

    const scheduledDate = new Date(bookingForm.scheduledAt);
    const address = bookingForm.address.trim();
    const notes = bookingForm.notes.trim();

    if (
      !bookingForm.scheduledAt ||
      Number.isNaN(scheduledDate.getTime()) ||
      scheduledDate <= new Date()
    ) {
      setError("Please choose a future date and time.");
      return;
    }

    if (address.length < 5 || address.length > 300) {
      setError("Service address must be between 5 and 300 characters.");
      return;
    }

    if (notes.length > 500) {
      setError("Additional notes cannot exceed 500 characters.");
      return;
    }

    const providerId = getId(
      chosenProvider.providerId || chosenProvider._id || chosenProvider.id
    );
    const serviceId = getId(chosenProvider.serviceId || selectedService._id);

    if (!providerId || !serviceId) {
      setError("The selected provider details are incomplete. Please try again.");
      return;
    }

    bookingSubmitLock.current = true;
    setBookingSaving(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          serviceId,
          providerId,
          scheduledAt: scheduledDate.toISOString(),
          address,
          notes,
        }),
      });

      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(getApiMessage(result, "Unable to create booking."));
      }

      setSelectedService(null);
      setBookingForm(emptyBookingForm);
      setAvailableProviders([]);
      setSelectedProviderId("");

      setMessage(getApiMessage(result, "Booking created successfully."));
      await loadBookings(token, user.role);
    } catch (err) {
      setError(err.message || "Unable to create booking.");
    } finally {
      bookingSubmitLock.current = false;
      setBookingSaving(false);
    }
  }

  async function updateBookingStatus(bookingId, status) {
    if (!token || user?.role !== "provider") {
      setError("Only a logged-in provider can update booking status.");
      return;
    }

    if (!["accepted", "rejected"].includes(status)) {
      setError("Invalid booking status.");
      return;
    }

    if (bookingActionLocks.current.size > 0) return;

    bookingActionLocks.current.add(bookingId);
    setBookingActionId(bookingId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/bookings/${bookingId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(getApiMessage(result, "Unable to update booking."));
      }

      setMessage(getApiMessage(result, `Booking ${status} successfully.`));
      await loadBookings(token, user.role);
    } catch (err) {
      setError(err.message || "Unable to update booking.");
    } finally {
      bookingActionLocks.current.delete(bookingId);
      setBookingActionId(null);
    }
  }

  async function cancelBooking(bookingId) {
    if (!token || user?.role !== "customer") {
      setError("Only a logged-in customer can cancel a booking.");
      return;
    }

    if (bookingActionLocks.current.size > 0) return;

    const booking = bookings.find((item) => item._id === bookingId);

    if (
      !booking ||
      !["pending", "accepted"].includes(
        String(booking.status || "").toLowerCase()
      )
    ) {
      setError("This booking can no longer be cancelled.");
      return;
    }

    if (!window.confirm("Are you sure you want to cancel this booking?")) {
      return;
    }

    bookingActionLocks.current.add(bookingId);
    setBookingActionId(bookingId);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/bookings/${bookingId}/cancel`,
        {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const result = await readJson(response);

      if (!response.ok) {
        throw new Error(getApiMessage(result, "Unable to cancel booking."));
      }

      setMessage(getApiMessage(result, "Booking cancelled successfully."));
      await loadBookings(token, user.role);
    } catch (err) {
      setError(err.message || "Unable to cancel booking.");
    } finally {
      bookingActionLocks.current.delete(bookingId);
      setBookingActionId(null);
    }
  }

  async function handleRefreshBookings() {
    if (
      bookingRefreshLock.current ||
      bookingActionLocks.current.size > 0 ||
      !token ||
      !user ||
      !["customer", "provider"].includes(user.role)
    ) {
      return;
    }

    bookingRefreshLock.current = true;
    setBookingRefreshLoading(true);

    try {
      await loadBookings(token, user.role);
    } finally {
      bookingRefreshLock.current = false;
      setBookingRefreshLoading(false);
    }
  }

  const categories = [
    "All",
    ...new Set(services.map((service) => service.category).filter(Boolean)),
  ];

  const filteredServices = services.filter((service) => {
    const query = searchTerm.trim().toLowerCase();

    const matchesSearch =
      !query ||
      [service.title, service.description, service.category]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));

    const matchesCategory =
      selectedCategory === "All" || service.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  function getServiceTitle(booking) {
    return typeof booking.serviceId === "object"
      ? booking.serviceId?.title || "Service"
      : "Service";
  }

  const currentUserId = getId(user?._id || user?.id);

  const providerServices = services.filter(
    (service) => getId(service.providerId) === currentUserId
  );

  const pendingBookings = bookings.filter(
    (booking) => String(booking.status || "").toLowerCase() === "pending"
  ).length;

  const acceptedBookings = bookings.filter(
    (booking) => String(booking.status || "").toLowerCase() === "accepted"
  ).length;

  const rejectedBookings = bookings.filter(
    (booking) => String(booking.status || "").toLowerCase() === "rejected"
  ).length;

  const completedBookings = bookings.filter(
    (booking) => String(booking.status || "").toLowerCase() === "completed"
  ).length;

  const cancelledBookings = bookings.filter(
    (booking) => String(booking.status || "").toLowerCase() === "cancelled"
  ).length;

  function getOtherPerson(booking) {
    const person =
      user?.role === "provider" ? booking.customerId : booking.providerId;

    if (person && typeof person === "object") {
      return person.name || person.email || "User";
    }

    return "User";
  }

  const filteredBookings = bookings.filter((booking) => {
    const query = bookingSearchTerm.trim().toLowerCase();

    const searchableValues = [
      getServiceTitle(booking),
      getOtherPerson(booking),
    ];

    const matchesSearch =
      !query ||
      searchableValues.some((value) =>
        String(value || "").toLowerCase().includes(query)
      );

    const status = String(booking.status || "").toLowerCase();

    const matchesStatus =
      bookingStatusFilter === "all" || status === bookingStatusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <main className="app">
      <header className="hero">
        <div className="hero-inner">
          <div className="brand-mark" aria-hidden="true">
            S
          </div>
          <div className="hero-copy">
            <p className="eyebrow">YOUR LOCAL SERVICES MARKETPLACE</p>
            <h1>ServiceHub</h1>
            <p>Reliable local services, all in one place.</p>
          </div>
        </div>
      </header>

      <div className="content">
        <section className="auth-panel">
          {!authReady ? (
            <p>Restoring your session...</p>
          ) : user ? (
            <div className="account-row">
              <div className="avatar">
                {(user.name || user.email || "U").charAt(0).toUpperCase()}
              </div>
              <div className="account-details">
                <h2>Welcome, {user.name || "User"}</h2>
                <p>
                  Signed in as <strong>{user.role}</strong> · {user.email}
                </p>
              </div>
              <button
                type="button"
                className="button button-secondary"
                onClick={handleLogout}
              >
                Log out
              </button>
            </div>
          ) : (
            <div className="auth-forms">
              {authMode === "login" ? (
                <form className="login-form" onSubmit={handleLogin}>
                  <div>
                    <h2>Welcome back</h2>
                    <p className="muted">
                      Log in to manage your services or bookings.
                    </p>
                  </div>

                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="login-email">Email</label>
                      <input
                        id="login-email"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="username"
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="login-password">Password</label>
                      <input
                        id="login-password"
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="current-password"
                        required
                      />
                    </div>
                  </div>

                  <div className="form-actions">
                    <button
                      type="submit"
                      className="button button-primary"
                      disabled={authLoading}
                    >
                      {authLoading ? "Logging in..." : "Login"}
                    </button>
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => {
                        setAuthMode("register");
                        setError("");
                        setMessage("");
                      }}
                    >
                      Create Account
                    </button>
                  </div>
                  <p className="muted auth-switch-text">
                    New to ServiceHub? Create an account to get started.
                  </p>
                </form>
              ) : (
                <form className="login-form" onSubmit={handleRegister}>
                  <div>
                    <p className="eyebrow">JOIN SERVICEHUB</p>
                    <h2>Create your account</h2>
                    <p className="muted">
                      Sign up as a customer or a service provider.
                    </p>
                  </div>

                  <div className="form-grid">
                    <div className="field field-wide">
                      <label htmlFor="register-name">Full name</label>
                      <input
                        id="register-name"
                        type="text"
                        value={registerName}
                        onChange={(event) => setRegisterName(event.target.value)}
                        placeholder="Enter your full name"
                        minLength={2}
                        maxLength={80}
                        autoComplete="name"
                        required
                      />
                    </div>
                    <div className="field field-wide">
                      <label htmlFor="register-email">Email address</label>
                      <input
                        id="register-email"
                        type="email"
                        value={registerEmail}
                        onChange={(event) =>
                          setRegisterEmail(event.target.value)
                        }
                        placeholder="you@example.com"
                        autoComplete="email"
                        required
                      />
                    </div>
                    <div className="field field-wide">
                      <label htmlFor="register-password">Password</label>
                      <input
                        id="register-password"
                        type="password"
                        value={registerPassword}
                        onChange={(event) =>
                          setRegisterPassword(event.target.value)
                        }
                        placeholder="At least 8 characters"
                        minLength={8}
                        autoComplete="new-password"
                        required
                      />
                      <small className="muted">
                        Use a password between 8 and 72 UTF-8 bytes.
                      </small>
                    </div>
                    <div className="field field-wide">
                      <label htmlFor="register-role">Join as</label>
                      <select
                        id="register-role"
                        value={registerRole}
                        onChange={(event) => setRegisterRole(event.target.value)}
                        required
                      >
                        <option value="customer">
                          Customer — Book services
                        </option>
                        <option value="provider">
                          Service Provider — Offer services
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="form-actions">
                    <button
                      type="submit"
                      className="button button-primary"
                      disabled={authLoading}
                    >
                      {authLoading ? "Creating Account..." : "Sign Up"}
                    </button>
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={() => {
                        setAuthMode("login");
                        setError("");
                        setMessage("");
                      }}
                    >
                      Back to Login
                    </button>
                  </div>
                  <p className="muted auth-switch-text">
                    Already have an account?{" "}
                    <button
                      type="button"
                      className="auth-text-button"
                      onClick={() => {
                        setAuthMode("login");
                        setError("");
                        setMessage("");
                      }}
                    >
                      Log in
                    </button>
                  </p>
                </form>
              )}
            </div>
          )}
        </section>

        {user?.role === "provider" && (
          <section className="provider-dashboard panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">PROVIDER WORKSPACE</p>
                <h2>Provider Dashboard</h2>
                <p className="muted">
                  Manage your listings and keep track of customer requests.
                </p>
              </div>
            </div>

            <div
              className="dashboard-nav"
              role="tablist"
              aria-label="Provider dashboard sections"
            >
              {[
                ["overview", "Overview"],
                ["services", "My Services"],
                ["bookings", "Bookings"],
              ].map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={providerTab === tab}
                  className={`dashboard-tab ${
                    providerTab === tab ? "active" : ""
                  }`}
                  onClick={() => setProviderTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>

            {providerTab === "overview" && (
              <div className="dashboard-stats">
                {[
                  ["My services", providerServices.length, "Services linked to your account"],
                  ["Pending requests", pendingBookings, "Waiting for your response"],
                  ["Accepted bookings", acceptedBookings, "Bookings you have accepted"],
                  ["Total bookings", bookings.length, "Requests returned by the API"],
                  ["Rejected bookings", rejectedBookings, "Requests you declined"],
                  ["Completed bookings", completedBookings, "Successfully completed"],
                  ["Cancelled bookings", cancelledBookings, "Bookings cancelled by customers"],
                ].map(([label, value, description]) => (
                  <article className="dashboard-stat" key={label}>
                    <p>{label}</p>
                    <strong>{value}</strong>
                    <small>{description}</small>
                  </article>
                ))}
              </div>
            )}

            {providerTab === "services" && (
              <>
                <div className="dashboard-list-panel">
                  <h3>My Services</h3>
                  {providerServices.length === 0 ? (
                    <p className="muted">
                      No services are currently linked to this provider
                      account. Choose a suggestion below or add your own
                      service.
                    </p>
                  ) : (
                    <ul className="dashboard-list">
                      {providerServices.map((service) => (
                        <li key={service._id}>
                          <span>
                            <strong>{service.title}</strong>
                            <small>{service.category || "Uncategorized"}</small>
                          </span>
                          <strong>
                            ₹{Number(service.price || 0).toLocaleString("en-IN")}
                          </strong>
                          <button
                            type="button"
                            className="delete-service-btn"
                            onClick={() => handleDelete(service._id)}
                          >
                            Delete
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="muted dashboard-hint">
                    Suggestions below are separate and will not be saved until
                    you add them.
                  </p>
                </div>

                <div className="suggestions-panel">
                  <div className="suggestions-heading">
                    <p className="eyebrow">GROW YOUR BUSINESS</p>
                    <h3>Suggestions for Your Business</h3>
                    <p className="muted">
                      Explore these service ideas. They are suggestions only.
                    </p>
                  </div>

                  <div className="suggestions-grid">
                    {serviceSuggestions.map((suggestion) => (
                      <article
                        className="suggestion-card"
                        key={suggestion.title}
                      >
                        <span className="suggestion-label">SERVICE IDEA</span>
                        <h4>{suggestion.title}</h4>
                        <p className="suggestion-category">
                          {suggestion.category}
                        </p>
                        <p className="suggestion-description">
                          {suggestion.description}
                        </p>
                        <div className="suggestion-footer">
                          <div>
                            <small>Example price</small>
                            <strong>
                              ₹
                              {Number(suggestion.price).toLocaleString("en-IN")}
                            </strong>
                          </div>
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={() => handleUseSuggestion(suggestion)}
                          >
                            Use This Idea
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                  <p className="muted suggestions-note">
                    Select an idea, review the details, and set your own price
                    before adding the service.
                  </p>
                </div>
              </>
            )}

            {providerTab === "bookings" && (
              <div className="dashboard-list-panel">
                <h3>Recent Booking Requests</h3>
                {bookingLoading ? (
                  <p className="muted">Loading bookings...</p>
                ) : filteredBookings.length === 0 ? (
                  <p className="muted">
                    {bookings.length === 0
                      ? "No booking requests have been returned for this account yet."
                      : "No bookings match your search or selected status."}
                  </p>
                ) : (
                  <ul className="dashboard-list">
                    {filteredBookings.slice(0, 5).map((booking) => (
                      <li key={booking._id}>
                        <span>
                          <strong>{getServiceTitle(booking)}</strong>
                          <small>{formatDate(booking.scheduledAt)}</small>
                        </span>
                        <span
                          className={`status-badge status-${getStatusClass(
                            booking.status
                          )}`}
                        >
                          {booking.status || "Unknown"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="muted dashboard-hint">
                  Accept or reject pending requests in Incoming Bookings below.
                </p>
              </div>
            )}
          </section>
        )}

        {canManageServices &&
          (user?.role !== "provider" || providerTab === "services") && (
            <form
              id="service-form"
              className="panel service-form"
              onSubmit={handleServiceSubmit}
            >
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">
                    {user.role === "provider"
                      ? "PROVIDER WORKSPACE"
                      : "ADMINISTRATION"}
                  </p>
                  <h2>{editingId ? "Edit Service" : "Add a Service"}</h2>
                </div>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="title">Service title</label>
                  <input
                    id="title"
                    name="title"
                    value={serviceForm.title}
                    onChange={handleServiceChange}
                    placeholder="e.g. AC Repair"
                    minLength={3}
                    maxLength={100}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="category">Category</label>
                  <input
                    id="category"
                    name="category"
                    value={serviceForm.category}
                    onChange={handleServiceChange}
                    placeholder="e.g. Home Services"
                    minLength={2}
                    maxLength={50}
                    required
                  />
                </div>
                <div className="field field-wide">
                  <label htmlFor="description">Description</label>
                  <textarea
                    id="description"
                    name="description"
                    value={serviceForm.description}
                    onChange={handleServiceChange}
                    placeholder="Describe what the service includes"
                    minLength={10}
                    maxLength={2000}
                    rows={3}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="price">Price (₹)</label>
                  <input
                    id="price"
                    name="price"
                    type="number"
                    min="0"
                    step="0.01"
                    value={serviceForm.price}
                    onChange={handleServiceChange}
                    required
                  />
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Service"
                      : "Add Service"}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={cancelEdit}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          )}

        {selectedService && canBook && (
          <form className="panel booking-form" onSubmit={handleBookingSubmit}>
            <div className="panel-heading">
              <div>
                <p className="eyebrow">NEW BOOKING</p>
                <h2>{selectedService.title}</h2>
                <p className="muted">
                  Starting price:{" "}
                  <strong>
                    ₹{Number(selectedService.price || 0).toLocaleString("en-IN")}
                  </strong>
                </p>
              </div>
            </div>

            <div className="form-grid">
              <div className="field field-wide">
                <label htmlFor="booking-provider">Select Service Provider</label>
                <select
                  id="booking-provider"
                  value={selectedProviderId}
                  onChange={(event) =>
                    setSelectedProviderId(event.target.value)
                  }
                  disabled={providersLoading || availableProviders.length === 0}
                  required
                >
                  <option value="">
                    {providersLoading
                      ? "Loading available providers..."
                      : availableProviders.length === 0
                        ? "No providers available for this service"
                        : "Choose a provider"}
                  </option>
                  {availableProviders.map((provider) => {
                    const providerId = getId(
                      provider.providerId || provider._id || provider.id
                    );

                    return (
                      <option
                        key={`${providerId}-${provider.serviceId || ""}`}
                        value={providerId}
                      >
                        {provider.providerName || provider.name || "Service Provider"}
                        {" — ₹"}
                        {Number(
                          provider.price ?? selectedService.price ?? 0
                        ).toLocaleString("en-IN")}
                      </option>
                    );
                  })}
                </select>
                {providersLoading && (
                  <small className="muted">
                    Finding providers who offer this service...
                  </small>
                )}
                {!providersLoading && availableProviders.length === 0 && (
                  <small className="muted">
                    Try refreshing the services or choose another service.
                  </small>
                )}
              </div>

              {selectedProviderId && (
                <div className="field field-wide">
                  <p className="muted">
                    Selected provider:{" "}
                    <strong>
                      {availableProviders.find(
                        (provider) =>
                          getId(
                            provider.providerId || provider._id || provider.id
                          ) === selectedProviderId
                      )?.providerName ||
                        availableProviders.find(
                          (provider) =>
                            getId(
                              provider.providerId ||
                                provider._id ||
                                provider.id
                            ) === selectedProviderId
                        )?.name ||
                        "Service Provider"}
                    </strong>
                    {" · Price: ₹"}
                    {Number(
                      availableProviders.find(
                        (provider) =>
                          getId(
                            provider.providerId || provider._id || provider.id
                          ) === selectedProviderId
                      )?.price ?? selectedService.price ?? 0
                    ).toLocaleString("en-IN")}
                  </p>
                </div>
              )}

              <div className="field">
                <label htmlFor="scheduledAt">Preferred date and time</label>
                <input
                  id="scheduledAt"
                  name="scheduledAt"
                  type="datetime-local"
                  min={getMinimumDateTime()}
                  value={bookingForm.scheduledAt}
                  onChange={handleBookingChange}
                  required
                />
              </div>

              <div className="field field-wide">
                <label htmlFor="booking-address">Service address</label>
                <textarea
                  id="booking-address"
                  name="address"
                  value={bookingForm.address}
                  onChange={handleBookingChange}
                  placeholder="Where should the service be provided?"
                  minLength={5}
                  maxLength={300}
                  rows={2}
                  required
                />
              </div>

              <div className="field field-wide">
                <label htmlFor="booking-notes">
                  Additional notes (optional)
                </label>
                <textarea
                  id="booking-notes"
                  name="notes"
                  value={bookingForm.notes}
                  onChange={handleBookingChange}
                  placeholder="Instructions for the provider"
                  maxLength={500}
                  rows={2}
                />
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={
                  bookingSaving ||
                  providersLoading ||
                  !selectedProviderId ||
                  availableProviders.length === 0
                }
              >
                {bookingSaving ? "Submitting Booking..." : "Confirm Booking"}
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  setSelectedService(null);
                  setBookingForm(emptyBookingForm);
                  setAvailableProviders([]);
                  setSelectedProviderId("");
                  setError("");
                  setMessage("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {message && (
          <div className="notice notice-success" role="status">
            {message}
          </div>
        )}
        {error && (
          <div className="notice notice-error" role="alert">
            {error}
          </div>
        )}

        {user &&
          ["customer", "provider"].includes(user.role) &&
          (user.role !== "provider" || providerTab === "bookings") && (
            <section className="section">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">YOUR ACTIVITY</p>
                  <h2>{canBook ? "My Bookings" : "Incoming Bookings"}</h2>
                </div>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={handleRefreshBookings}
                  disabled={
                    bookingRefreshLoading ||
                    bookingLoading ||
                    bookingActionId !== null
                  }
                >
                  {bookingRefreshLoading || bookingLoading
                    ? "Refreshing..."
                    : "Refresh Bookings"}
                </button>
              </div>

              <div className="booking-filter-panel">
                <div className="booking-search-field">
                  <label htmlFor="booking-search">Search bookings</label>
                  <input
                    id="booking-search"
                    type="search"
                    placeholder="Search service or person..."
                    value={bookingSearchTerm}
                    onChange={(event) =>
                      setBookingSearchTerm(event.target.value)
                    }
                  />
                </div>
                <div className="booking-status-field">
                  <label htmlFor="booking-status-filter">
                    Filter by status
                  </label>
                  <select
                    id="booking-status-filter"
                    value={bookingStatusFilter}
                    onChange={(event) =>
                      setBookingStatusFilter(event.target.value)
                    }
                  >
                    <option value="all">All statuses</option>
                    <option value="pending">Pending</option>
                    <option value="accepted">Accepted</option>
                    <option value="rejected">Rejected</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              {bookingLoading ? (
                <p className="muted">Loading bookings...</p>
              ) : filteredBookings.length === 0 ? (
                <div className="empty-state">
                  <h3>
                    {bookings.length === 0
                      ? "No bookings yet"
                      : "No matching bookings"}
                  </h3>
                  <p className="muted">
                    {bookings.length === 0
                      ? canBook
                        ? "Browse available services and book one when you are ready."
                        : "New customer requests will appear here."
                      : "Try changing your search term or status filter."}
                  </p>
                  {bookings.length > 0 &&
                    (bookingSearchTerm || bookingStatusFilter !== "all") && (
                      <button
                        type="button"
                        className="button button-secondary"
                        onClick={() => {
                          setBookingSearchTerm("");
                          setBookingStatusFilter("all");
                        }}
                      >
                        Clear booking filters
                      </button>
                    )}
                </div>
              ) : (
                <div className="booking-grid">
                  {filteredBookings.map((booking) => (
                    <article className="booking-card" key={booking._id}>
                      <div className="booking-card-heading">
                        <h3>{getServiceTitle(booking)}</h3>
                        <span
                          className={`status-badge status-${getStatusClass(
                            booking.status
                          )}`}
                        >
                          {booking.status || "Unknown"}
                        </span>
                      </div>

                      <div className="booking-details">
                        <p>
                          <span>{canBook ? "Provider" : "Customer"}</span>
                          <strong>{getOtherPerson(booking)}</strong>
                        </p>
                        <p>
                          <span>Scheduled</span>
                          <strong>{formatDate(booking.scheduledAt)}</strong>
                        </p>
                        <p>
                          <span>Address</span>
                          <strong>{booking.address || "Not specified"}</strong>
                        </p>
                        {booking.notes && (
                          <p>
                            <span>Notes</span>
                            <strong>{booking.notes}</strong>
                          </p>
                        )}
                      </div>

                      <div className="booking-card-footer">
                        <div>
                          <span className="muted">Booking price</span>
                          <strong className="service-price">
                            ₹
                            {Number(booking.price || 0).toLocaleString("en-IN")}
                          </strong>
                        </div>

                        {user.role === "provider" &&
                          String(booking.status || "").toLowerCase() ===
                            "pending" && (
                            <div className="card-actions">
                              <button
                                type="button"
                                className="button button-primary"
                                disabled={bookingActionId !== null}
                                onClick={() =>
                                  updateBookingStatus(booking._id, "accepted")
                                }
                              >
                                {bookingActionId === booking._id
                                  ? "Updating..."
                                  : "Accept"}
                              </button>
                              <button
                                type="button"
                                className="button button-danger-outline"
                                disabled={bookingActionId !== null}
                                onClick={() =>
                                  updateBookingStatus(booking._id, "rejected")
                                }
                              >
                                {bookingActionId === booking._id
                                  ? "Updating..."
                                  : "Reject"}
                              </button>
                            </div>
                          )}

                        {canBook &&
                          ["pending", "accepted"].includes(
                            String(booking.status || "").toLowerCase()
                          ) && (
                            <button
                              type="button"
                              className="button button-danger-outline"
                              disabled={bookingActionId !== null}
                              onClick={() => cancelBooking(booking._id)}
                            >
                              {bookingActionId === booking._id
                                ? "Cancelling..."
                                : "Cancel Booking"}
                            </button>
                          )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

        {user?.role !== "provider" && (
          <section className="section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">FIND THE RIGHT HELP</p>
                <h2>Available Services</h2>
                <p className="muted">
                  {filteredServices.length} of {services.length} services
                </p>
              </div>
              <button
                type="button"
                className="button button-secondary"
                onClick={loadServices}
                disabled={loading}
              >
                {loading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            <div className="filter-panel">
              <div className="search-field">
                <span aria-hidden="true">⌕</span>
                <input
                  type="search"
                  aria-label="Search services"
                  placeholder="Search services, descriptions..."
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
              </div>
              <div className="field category-filter">
                <label htmlFor="category-filter">Category</label>
                <select
                  id="category-filter"
                  value={selectedCategory}
                  onChange={(event) => setSelectedCategory(event.target.value)}
                >
                  {categories.map((category) => (
                    <option value={category} key={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <p className="muted">Loading services...</p>
            ) : filteredServices.length === 0 ? (
              <div className="empty-state">
                <h3>No services found</h3>
                <p className="muted">Try a different search or category.</p>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => {
                    setSearchTerm("");
                    setSelectedCategory("All");
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="service-grid">
                {filteredServices.map((service) => {
                  const serviceProviderId = getId(service.providerId);
                  const isOwner =
                    Boolean(currentUserId) &&
                    serviceProviderId === currentUserId;

                  const canManageThisService =
                    user?.role === "admin" ||
                    (user?.role === "provider" && isOwner);

                  return (
                    <ServiceCard
                      key={service._id}
                      service={service}
                      canManage={canManageThisService}
                      canBook={Boolean(canBook)}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                      onBook={handleBook}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}

        <footer className="footer">
          <span>© {new Date().getFullYear()} ServiceHub</span>
          <span>Local services, made simpler.</span>
        </footer>
      </div>
    </main>
  );
}

export default App;