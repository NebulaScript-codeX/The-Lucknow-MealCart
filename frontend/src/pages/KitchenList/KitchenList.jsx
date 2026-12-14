import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import Navbar from "../../components/Navbar/Navbar";
import Footer from "../../components/Footer/Footer";
import axiosInstance from "../../utils/axiosInstance";

import "./KitchenList.css";

// =====================================================
// IMAGE HELPER
// =====================================================

const getImageUrl = (image) => {
  if (!image) {
    return "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=500&q=80";
  }

  // Already a complete URL
  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  // Normalize Windows path
  const normalizedPath = image.replace(/\\/g, "/");

  // Get backend base URL from axiosInstance
  const baseURL = axiosInstance.defaults?.baseURL || "";

  // Remove trailing slash from base URL
  const cleanBaseURL = baseURL.replace(/\/+$/, "");

  // Remove leading slash from image path
  const cleanImagePath = normalizedPath.replace(/^\/+/, "");

  return `${cleanBaseURL}/${cleanImagePath}`;
};

// =====================================================
// SKELETON CARD
// =====================================================

function SkeletonCard() {
  return (
    <div className="kitchen-card skeleton-card">
      <div className="skeleton-img" />
      <div className="skeleton-line skeleton-line-lg" />
      <div className="skeleton-line skeleton-line-sm" />
    </div>
  );
}

// =====================================================
// KITCHEN CARD
// =====================================================

function KitchenCard({ kitchen, index }) {
  const navigate = useNavigate();

  const kitchenName =
    kitchen?.name || kitchen?.title || kitchen?.kitchenName || "Kitchen";

  const imageUrl = getImageUrl(kitchen?.image);

  const rating =
    kitchen?.rating !== undefined && kitchen?.rating !== null
      ? Number(kitchen.rating)
      : null;

  const cuisine = kitchen?.cuisine || "Fresh Homemade Meals • Multi-Cuisine";

  const deliveryTime = kitchen?.deliveryTime || "30-40 mins";

  const location = kitchen?.location || kitchen?.area || "Lucknow";

  const isOpen = kitchen?.isOpen !== false;

  const handleKitchenClick = () => {
    if (kitchen?._id) {
      navigate(`/kitchen/${kitchen._id}`);
    }
  };

  return (
    <div
      className="kitchen-card"
      style={{
        animationDelay: `${(index % 8) * 60}ms`,
      }}
      onClick={handleKitchenClick}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          handleKitchenClick();
        }
      }}
    >
      {/* IMAGE */}
      <div className="kitchen-card-img-wrap">
        <img
          src={imageUrl}
          alt={kitchenName}
          onError={(event) => {
            event.currentTarget.src =
              "https://images.unsplash.com/photo-1600891964599-f61ba0e24092?w=500&q=80";
          }}
        />

        {isOpen ? (
          <span className="kitchen-badge kitchen-badge-open">Open</span>
        ) : (
          <span className="kitchen-badge kitchen-badge-closed">Closed</span>
        )}
      </div>

      {/* CONTENT */}
      <div className="kitchen-card-body">
        <div className="kitchen-card-top">
          <h3>{kitchenName}</h3>

          {rating !== null && !Number.isNaN(rating) && (
            <span className="kitchen-rating">★ {rating.toFixed(1)}</span>
          )}
        </div>

        <p className="kitchen-cuisine">{cuisine}</p>

        <div className="kitchen-card-meta">
          <span>{deliveryTime}</span>

          <span className="dot">•</span>

          <span>{location}</span>
        </div>
      </div>

      {/* HOVER CTA */}
      <div className="kitchen-card-hover-cta">View Menu →</div>
    </div>
  );
}

function KaggleRestaurantCard({ restaurant }) {
  const cuisines = Array.isArray(restaurant.cuisines)
    ? restaurant.cuisines.join(", ")
    : "";

  return (
    <article className="kaggle-restaurant-card">
      <div className="kaggle-restaurant-card-top">
        <span className="kaggle-source-badge">Kaggle dataset listing</span>
        <span className="kaggle-rating">
          ★ {Number(restaurant.rating).toFixed(1)}
        </span>
      </div>

      <h3>{restaurant.restaurantName}</h3>
      <p className="kaggle-cuisines">{cuisines || "Cuisine not specified"}</p>

      <dl className="kaggle-restaurant-details">
        <div>
          <dt>Average price</dt>
          <dd>₹{Number(restaurant.averagePrice).toLocaleString("en-IN")} for one</dd>
        </div>
        <div>
          <dt>Average delivery time</dt>
          <dd>{restaurant.averageDeliveryTime}</dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>{restaurant.location}</dd>
        </div>
      </dl>

      {restaurant.safetyMeasure && (
        <p className="kaggle-safety">
          <strong>Dataset safety information:</strong> {restaurant.safetyMeasure}
        </p>
      )}

      <p className="kaggle-listing-disclaimer">
        Dataset listing only — not a registered Meal Cart provider. Menu,
        availability, and ordering are not provided here.
      </p>
    </article>
  );
}

// =====================================================
// MAIN COMPONENT
// =====================================================

export default function KitchenList() {
  const [kitchens, setKitchens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [restaurants, setRestaurants] = useState([]);
  const [restaurantsLoading, setRestaurantsLoading] = useState(true);
  const [restaurantsError, setRestaurantsError] = useState("");
  const [restaurantSearch, setRestaurantSearch] = useState("");
  const [restaurantLocation, setRestaurantLocation] = useState("Lucknow");
  const [restaurantSort, setRestaurantSort] = useState("");
  const [restaurantPage, setRestaurantPage] = useState(1);
  const [restaurantPagination, setRestaurantPagination] = useState({
    page: 1,
    limit: 12,
    totalRecords: 0,
    totalPages: 0,
  });
  const [restaurantRetry, setRestaurantRetry] = useState(0);

  // ===================================================
  // FETCH KITCHENS
  // ===================================================

  useEffect(() => {
    let mounted = true;

    const fetchKitchens = async () => {
      try {
        setLoading(true);
        setError("");

        const res = await axiosInstance.get("/kitchen/all");

        console.log("Kitchen API Response:", res.data);

        const responseData = res.data;

        let kitchenData = [];

        if (Array.isArray(responseData)) {
          kitchenData = responseData;
        } else if (Array.isArray(responseData?.data)) {
          kitchenData = responseData.data;
        } else if (Array.isArray(responseData?.kitchens)) {
          kitchenData = responseData.kitchens;
        } else if (Array.isArray(responseData?.data?.kitchens)) {
          kitchenData = responseData.data.kitchens;
        }

        if (mounted) {
          setKitchens(kitchenData);
        }
      } catch (err) {
        console.error("Fetch Kitchens Error:", err);

        if (mounted) {
          setError(
            err?.response?.data?.message ||
              "Unable to load kitchens. Please try again later.",
          );

          setKitchens([]);
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchKitchens();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setRestaurantsLoading(true);
      setRestaurantsError("");

      try {
        const response = await axiosInstance.get("/kaggle-restaurants", {
          params: {
            page: restaurantPage,
            limit: 12,
            search: restaurantSearch.trim() || undefined,
            location: restaurantLocation.trim() || undefined,
            sort: restaurantSort || undefined,
          },
          signal: controller.signal,
        });

        setRestaurants(response.data.data || []);
        setRestaurantPagination(response.data.pagination);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        console.error("Fetch Kaggle Restaurants Error:", requestError);
        setRestaurantsError(
          requestError?.response?.data?.message ||
            "Unable to load restaurant listings. Please try again.",
        );
        setRestaurants([]);
      } finally {
        if (!controller.signal.aborted) {
          setRestaurantsLoading(false);
        }
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    restaurantPage,
    restaurantSearch,
    restaurantLocation,
    restaurantSort,
    restaurantRetry,
  ]);

  // ===================================================
  // SEARCH FILTER
  // ===================================================

  const filteredKitchens = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return kitchens;
    }

    return kitchens.filter((kitchen) => {
      const name = String(
        kitchen?.name || kitchen?.title || kitchen?.kitchenName || "",
      ).toLowerCase();

      const cuisine = String(kitchen?.cuisine || "").toLowerCase();

      const location = String(
        kitchen?.location || kitchen?.area || "",
      ).toLowerCase();

      return (
        name.includes(query) ||
        cuisine.includes(query) ||
        location.includes(query)
      );
    });
  }, [kitchens, search]);

  // ===================================================
  // RENDER
  // ===================================================

  return (
    <>
      <Navbar />

      {/* =================================================
          HERO
      ================================================= */}

      <section className="kitchen-list-hero">
        <span className="kitchen-list-tag">✦ Meal Cart Marketplace</span>

        <h1>
          Discover Registered <span>Provider Kitchens</span>
        </h1>

        <p>
          Explore kitchens registered by Meal Cart providers and browse their
          available meals.
        </p>

        {/* SEARCH */}
        <div className="kitchen-search-bar">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="11"
              cy="11"
              r="7"
              stroke="currentColor"
              strokeWidth="2"
            />

            <path
              d="M21 21l-4.3-4.3"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>

          <input
            type="text"
            placeholder="Search kitchens, cuisines or locations..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              style={{
                border: "none",
                background: "transparent",
                cursor: "pointer",
                fontSize: "18px",
              }}
            >
              ×
            </button>
          )}
        </div>
      </section>

      {/* =================================================
          KITCHEN LIST
      ================================================= */}

      <section className="kitchen-list-section">
        <div className="provider-kitchens-heading">
          <span className="provider-kitchens-label">Meal Cart marketplace</span>
          <h2>Provider-owned kitchens</h2>
          <p>These kitchens are registered and managed by Meal Cart providers.</p>
        </div>

        {/* ERROR */}
        {error && <div className="kitchen-error">{error}</div>}

        {/* LOADING */}
        {loading ? (
          <div className="kitchen-grid">
            {Array.from({ length: 8 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : filteredKitchens.length === 0 ? (
          /* EMPTY */
          <div className="kitchen-empty">
            <p>
              {search
                ? `No kitchens found for "${search}" 🍽️`
                : "No kitchens available right now 🍽️"}
            </p>

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                style={{
                  marginTop: "12px",
                  cursor: "pointer",
                }}
              >
                Clear Search
              </button>
            )}
          </div>
        ) : (
          /* RESULTS */
          <div className="kitchen-grid">
            {filteredKitchens.map((kitchen, index) => (
              <KitchenCard
                key={kitchen?._id || index}
                kitchen={kitchen}
                index={index}
              />
            ))}
          </div>
        )}
      </section>

      <section
        className="kaggle-listings-section"
        aria-labelledby="kaggle-listings-title"
      >
        <div className="kaggle-listings-heading">
          <span className="provider-kitchens-label">
            Independent dataset listings
          </span>
          <h2 id="kaggle-listings-title">More restaurants to discover</h2>
          <p>
            Restaurant details sourced from Kaggle. These listings are separate
            from Meal Cart providers and do not support ordering.
          </p>
        </div>

        <div className="kaggle-listing-controls">
          <label>
            <span>Search restaurants or cuisines</span>
            <input
              type="search"
              value={restaurantSearch}
              onChange={(event) => {
                setRestaurantSearch(event.target.value);
                setRestaurantPage(1);
              }}
              placeholder="e.g. kebab, pizza"
            />
          </label>

          <label>
            <span>Location</span>
            <input
              type="search"
              value={restaurantLocation}
              onChange={(event) => {
                setRestaurantLocation(event.target.value);
                setRestaurantPage(1);
              }}
              placeholder="All locations"
            />
          </label>

          <label>
            <span>Sort by rating</span>
            <select
              value={restaurantSort}
              onChange={(event) => {
                setRestaurantSort(event.target.value);
                setRestaurantPage(1);
              }}
            >
              <option value="">Restaurant name</option>
              <option value="rating_desc">Highest rating</option>
              <option value="rating_asc">Lowest rating</option>
            </select>
          </label>
        </div>

        {restaurantsError && (
          <div
            className="kaggle-listings-state kaggle-listings-error"
            role="alert"
          >
            <p>{restaurantsError}</p>
            <button
              type="button"
              onClick={() => setRestaurantRetry((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        )}

        {restaurantsLoading ? (
          <div className="kaggle-restaurant-grid" aria-label="Loading restaurants">
            {Array.from({ length: 6 }).map((_, index) => (
              <div className="kaggle-restaurant-skeleton" key={index} />
            ))}
          </div>
        ) : restaurantsError ? null : restaurants.length === 0 ? (
          <div className="kaggle-listings-state">
            No dataset listings match those filters.
          </div>
        ) : (
          <>
            <p className="kaggle-result-count">
              Showing {(restaurantPage - 1) * restaurantPagination.limit + 1}–
              {(restaurantPage - 1) * restaurantPagination.limit + restaurants.length} of{" "}
              {restaurantPagination.totalRecords} listings
            </p>
            <div className="kaggle-restaurant-grid">
              {restaurants.map((restaurant) => (
                <KaggleRestaurantCard key={restaurant._id} restaurant={restaurant} />
              ))}
            </div>
            {restaurantPagination.totalPages > 1 && (
              <nav className="kaggle-pagination" aria-label="Restaurant listing pages">
                <button
                  type="button"
                  disabled={restaurantPage <= 1}
                  onClick={() => setRestaurantPage((page) => page - 1)}
                >
                  Previous
                </button>
                <span>
                  Page {restaurantPagination.page} of {restaurantPagination.totalPages}
                </span>
                <button
                  type="button"
                  disabled={restaurantPage >= restaurantPagination.totalPages}
                  onClick={() => setRestaurantPage((page) => page + 1)}
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      <Footer />
    </>
  );
}
