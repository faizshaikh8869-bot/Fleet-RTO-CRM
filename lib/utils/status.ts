export interface StatusBadgeInfo {
  label: string;
  className: string;
}

export function getDocumentStatusBadge(daysLeft: number): StatusBadgeInfo {
  if (daysLeft < 0) {
    return {
      label: `Expired (${Math.abs(daysLeft)}d ago)`,
      className: "bg-light-error-container text-light-on-error-container",
    };
  }
  if (daysLeft === 0) {
    return {
      label: "Expires Today",
      className: "bg-light-error-container text-light-on-error-container",
    };
  }
  if (daysLeft === 1) {
    return {
      label: "Expires Tomorrow",
      className: "bg-light-error-container text-light-on-error-container",
    };
  }
  if (daysLeft <= 15) {
    return {
      label: `${daysLeft} Days Left`,
      className: "bg-warning-container text-on-warning-container",
    };
  }
  if (daysLeft <= 30) {
    return {
      label: `${daysLeft} Days Left`,
      className: "bg-pending-container text-on-pending-container",
    };
  }
  return {
    label: "Valid",
    className: "bg-success-container text-on-success-container",
  };
}
