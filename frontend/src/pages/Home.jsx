const FLEET_SHOWCASE = [
  {
    id: "excavator",
    name: "Hydraulic Crawler Excavators",
    category: "EXCAVATOR",
    image: "/images/vehicles/demo-excavator.jpg",
    tag: "Earthmoving & Basements",
    rateHourly: "₹2,200 - ₹3,500 / hr",
    rateDaily: "₹16,000 - ₹24,000 / day",
    specs: "0.8 - 1.2 m³ bucket · 360° rotation · Rock breaker attachment available",
    bestFor: "Deep multi-level basement excavation, heavy rock breaking, and site earth clearance.",
    action: "Rent Excavator",
  },
  {
    id: "jcb",
    name: "JCB 3DX & 4DX Backhoe Loaders",
    category: "JCB",
    image: "/images/vehicles/demo-backhoe.jpg",
    tag: "Foundations & Trenching",
    rateHourly: "₹1,500 - ₹2,000 / hr",
    rateDaily: "₹11,000 - ₹15,000 / day",
    specs: "76 HP Turbo · 1.1 m³ loader · 4.77m max digging depth · 4WD / 2WD",
    bestFor: "Residential foundation digging, electrical/plumbing trenching, and material loading.",
    action: "Rent JCB",
  },
  {
    id: "crane",
    name: "Mobile Telescopic & Hydra Cranes",
    category: "CRANE",
    image: "/images/vehicles/vehicle-crane.jpg",
    tag: "Steel Erection & Heavy Lifts",
    rateHourly: "₹2,500 - ₹4,500 / hr",
    rateDaily: "₹18,000 - ₹32,000 / day",
    specs: "12T - 50T capacity · 35m telescopic boom · Safe Load Indicator (SLI)",
    bestFor: "Structural steel girder erection, precast slab placement, and rooftop plant equipment.",
    action: "Rent Crane",
  },
  {
    id: "tipper",
    name: "Tipper Trucks & Heavy Dumpers",
    category: "TIPPER",
    image: "/images/vehicles/demo-tipper.jpg",
    tag: "Hauling & Debris Disposal",
    rateHourly: "₹1,200 - ₹1,800 / hr",
    rateDaily: "₹9,000 - ₹14,000 / day",
    specs: "10T - 25T payload · 6 to 12 wheeler · Heavy-duty hydraulic tipping body",
    bestFor: "Hauling excavated dirt, aggregate & river sand delivery, and site debris removal.",
    action: "Rent Tipper",
  },
  {
    id: "roller",
    name: "Vibratory Soil Compactors & Rollers",
    category: "COMPACTOR",
    image: "/images/vehicles/vehicle-roller.jpg",
    tag: "Road Works & Compaction",
    rateHourly: "₹1,500 - ₹2,200 / hr",
    rateDaily: "₹11,000 - ₹16,000 / day",
    specs: "10T - 12T operating weight · High-amplitude vibratory drum · Hydrostatic drive",
    bestFor: "Subgrade soil compaction, gravel road base preparation, and asphalt road paving.",
    action: "Rent Compactor",
  },
  {
    id: "mixer",
    name: "Transit Concrete Mixers",
    category: "CONCRETE_MIXER",
    image: "/images/vehicles/vehicle-mixer.jpg",
    tag: "RMC & Slab Casting",
    rateHourly: "₹1,800 - ₹2,500 / hr",
    rateDaily: "₹14,000 - ₹20,000 / day",
    specs: "6m³ - 7m³ drum · Anti-segregation spiral blades · Fast hydraulic discharge chute",
    bestFor: "Foundation raft concrete, reinforced structural columns, and roof slab casting.",
    action: "Rent Mixer",
  },
];

const highlights = [
  {
    number: "01",
    icon: "📍",
    title: "One-Click GPS Match",
    description: "Instant proximity matching strictly within 50 km of your site to eliminate long transport delays.",
  },
  {
    number: "02",
    icon: "📄",
    title: "Admin-Verified Machinery",
    description: "Every machine's RC Book, Fitness Certificate, and Commercial Insurance are verified by our team.",
  },
  {
    number: "03",
    icon: "👷",
    title: "Wet Lease Operator & Fuel",
    description: "All standard hourly and daily rentals include an experienced, licensed operator and operating fuel.",
  },
  {
    number: "04",
    icon: "⚡",
    title: "Live GPS Trip Tracking",
    description: "Watch your dispatched equipment travel live to your worksite with accurate arrival estimates.",
  },
];

function Home({ onNavigate }) {
  return (
    <div className="home-page">
      {/* Immersive Hero Section with Authentic Construction Fleet Photography */}
      <section className="hero hero-immersive">
        <img
          className="home-hero-background"
          src="/images/vehicles/hero-fleet.jpg"
          alt="Heavy yellow construction machinery working on an active infrastructure site"
        />
        <div className="home-hero-shade" aria-hidden="true" />
        <div className="hero-copy">
          <span className="eyebrow">
            <span className="eyebrow-dot" /> CONSTRUCTGO · HEAVY EQUIPMENT RENTAL NETWORK
          </span>
          <h1>
            Power Your Construction Site. <span>Rent Heavy Machinery Near You.</span>
          </h1>
          <p>
            Rent verified JCBs, hydraulic excavators, mobile cranes, and tipper trucks stationed
            within 50 km of your site. Transparent rates, certified operators, and real-time GPS dispatch.
          </p>
          <div className="hero-actions">
            <button
              className="button button-primary"
              type="button"
              onClick={() => onNavigate("customer-register")}
            >
              Explore Machinery Fleet <span aria-hidden="true">→</span>
            </button>
            <button
              className="button button-outline"
              type="button"
              onClick={() => onNavigate("login")}
            >
              Login
            </button>
          </div>
          <button
            className="home-owner-link"
            type="button"
            onClick={() => onNavigate("owner-register")}
          >
            Own heavy machinery? <strong>Join as a vehicle owner & earn</strong>
            <span aria-hidden="true">→</span>
          </button>
          <div className="hero-note">
            <span className="hero-note-icon" aria-hidden="true">✓</span>
            Strict 50 km Proximity · Admin-Verified RC Documents · Wet Lease Operators Included
          </div>
        </div>
        <div className="home-hero-proof">
          <span className="home-hero-proof-icon" aria-hidden="true">✓</span>
          <div>
            <strong>Verified Heavy Fleet Ready</strong>
            <span>JCBs · Excavators · Cranes · Tippers · Rollers</span>
          </div>
        </div>
      </section>

      {/* Trust & Policy Metrics Strip */}
      <section className="home-trust-strip" aria-label="ConstructGo benefits">
        <div>
          <strong>50 km</strong>
          <span>Max Proximity Radius</span>
        </div>
        <div>
          <strong>100%</strong>
          <span>Admin-Verified RC Books</span>
        </div>
        <div>
          <strong>Wet Lease</strong>
          <span>Operator & Fuel Included</span>
        </div>
        <div>
          <strong>Real-Time</strong>
          <span>Live GPS Trip Tracking</span>
        </div>
      </section>

      {/* Featured Machinery Fleet Showcase with Real Project Vehicle Photos */}
      <section className="home-fleet-section" aria-label="Available Equipment Fleet">
        <div className="section-heading">
          <div>
            <span className="eyebrow">EQUIPMENT CATALOG</span>
            <h2>Heavy Machinery Ready for Dispatch</h2>
          </div>
          <p>
            Select from our verified construction fleet. Direct owner bookings within 50 km of your job site.
          </p>
        </div>

        <div className="home-fleet-grid">
          {FLEET_SHOWCASE.map((item) => (
            <article className="home-fleet-card" key={item.id}>
              <div className="home-fleet-image-wrap">
                <img src={item.image} alt={item.name} loading="lazy" />
                <span className="home-fleet-badge">{item.tag}</span>
                <span className="home-fleet-rate-badge">{item.rateHourly}</span>
              </div>
              <div className="home-fleet-body">
                <h3>{item.name}</h3>
                <div className="home-fleet-specs">
                  <strong>Specs:</strong> {item.specs}
                </div>
                <p className="home-fleet-best-for">
                  <strong>Best for:</strong> {item.bestFor}
                </p>
                <div className="home-fleet-rates-row">
                  <span>Shift Rate: <strong>{item.rateDaily}</strong></span>
                </div>
                <button
                  className="home-fleet-action-btn"
                  type="button"
                  onClick={() => onNavigate("customer-register")}
                >
                  {item.action} <span aria-hidden="true">→</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Project Worksites in Action Gallery */}
      <section className="home-gallery-wrapper" aria-label="Active construction projects">
        <div className="section-heading">
          <div>
            <span className="eyebrow">FIELD OPERATIONS</span>
            <h2>Machinery at Work on Active Sites</h2>
          </div>
          <p>Heavy equipment powering residential, commercial, and highway infrastructure projects.</p>
        </div>
        <div className="work-gallery">
          <article className="work-gallery-main">
            <img
              src="/images/vehicles/hero-fleet.jpg"
              alt="Heavy crawler excavator and backhoe loader mass earthmoving"
            />
            <div className="gallery-label">
              <span>01</span> Earthmoving & Deep Excavation Site
            </div>
          </article>
          <article className="work-gallery-side">
            <img
              src="/images/vehicles/vehicle-crane.jpg"
              alt="Telescopic mobile crane lifting structural steel beam"
            />
            <div className="gallery-label">
              <span>02</span> High-Elevation Steel Erection
            </div>
          </article>
        </div>
      </section>

      {/* How ConstructGo Works */}
      <section className="how-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">HOW IT WORKS</span>
            <h2>From Search to Site in 4 Simple Steps</h2>
          </div>
          <p>The fastest and most transparent way to deploy heavy machinery to your worksite.</p>
        </div>
        <div className="highlight-grid">
          {highlights.map((item) => (
            <article className="highlight-card" key={item.number}>
              <div className="highlight-card-top">
                <span className="highlight-icon" aria-hidden="true">{item.icon}</span>
                <span className="highlight-number">STEP {item.number}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <span className="highlight-card-line" aria-hidden="true" />
            </article>
          ))}
        </div>
      </section>

      {/* Bottom Conversion Call-to-Action */}
      <section className="home-bottom-cta">
        <div>
          <span className="eyebrow">READY TO DEPLOY?</span>
          <h2>Let’s Get Your Next Project Moving.</h2>
          <p>Join thousands of contractors and equipment owners on India's dedicated construction rental platform.</p>
        </div>
        <div className="home-bottom-actions">
          <button className="button button-primary" type="button" onClick={() => onNavigate("customer-register")}>
            Find Equipment Now <span aria-hidden="true">→</span>
          </button>
          <button className="button button-outline" type="button" onClick={() => onNavigate("owner-register")}>
            List Your Machinery Fleet
          </button>
        </div>
      </section>
    </div>
  );
}

export default Home;
