import PropertyCard from "./PropertyCard";

export default function PropertyList({ properties, showFavorite = true }) {
  return (
    <div className="property-grid">
      {properties.map((p) => (
        <PropertyCard key={p.id} property={p} showFavorite={showFavorite} />
      ))}
    </div>
  );
}
