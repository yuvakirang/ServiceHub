
function ServiceCard({
  service,
  canManage,
  canBook,
  onEdit,
  onDelete,
  onBook,
}) {
  const providerId =
    typeof service?.providerId === "object"
      ? service.providerId?._id
      : service?.providerId;

  const hasProvider = Boolean(providerId);

  const price = Number(service?.price ?? 0);

  return (
    <article className="service-card">
      <div className="service-card-top">
        <span className="category-pill">
          {service.category || "Uncategorized"}
        </span>
      </div>

      <h3>{service.title}</h3>

      <p className="service-description">
        {service.description}
      </p>

      <div className="service-card-bottom">
        <strong className="service-price">
          ₹{price.toLocaleString("en-IN")}
        </strong>
      </div>

      {canManage && (
        <div className="card-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={() => onEdit(service)}
          >
            Edit
          </button>

          <button
            type="button"
            className="button button-danger-outline"
            onClick={() => onDelete(service._id)}
          >
            Delete
          </button>
        </div>
      )}

      {canBook && (
        <button
          type="button"
          className="button button-primary book-button"
          disabled={!hasProvider}
          onClick={() => onBook(service)}
        >
          {hasProvider ? "Book Service" : "Currently Unavailable"}
        </button>
      )}
    </article>
  );
}

export default ServiceCard;