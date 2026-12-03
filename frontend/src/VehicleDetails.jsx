import { useEffect, useState } from "react";
import { getVehicleById } from "../services/vehicleApi";

function VehicleDetails({ vehicleId, onBack }) {
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadVehicle() {
      try {
        setLoading(true);
        setError("");

        const data = await getVehicleById(vehicleId);
        setVehicle(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadVehicle();
  }, [vehicleId]);

  if (loading) {
    return <p>Loading vehicle details...</p>;
  }

  if (error) {
    return <p className="error-message">{error}</p>;
  }

  if (!vehicle) {
    return <p>Vehicle not found.</p>;
  }

  return (
    <div className="vehicle-details">

      <button className="back-btn" onClick={onBack}>
        ← Back to Dashboard
      </button>

      <div className="details-container">

        <div className="details-image">
          {vehicle.image ? (
            <img
              src={vehicle.image}
              alt={vehicle.name}
            />
          ) : (
            <div className="no-image">
              Vehicle Image Not Available
            </div>
          )}
        </div>

        <div className="details-info">

          <h1>{vehicle.name}</h1>

          <p>
            <strong>Category:</strong> {vehicle.category}
          </p>

          <p>
            <strong>Description:</strong>{" "}
            {vehicle.description || "No description provided"}
          </p>

          <p>
            <strong>Location:</strong> {vehicle.location}
          </p>

          <p>
            <strong>Owner:</strong> {vehicle.owner_name}
          </p>

          <h2 className="vehicle-price">
            ₹{vehicle.hourly_rate} / hour
          </h2>

          <button className="book-btn">
            Book This Vehicle
          </button>

        </div>

      </div>
    </div>
  );
}

export default VehicleDetails;