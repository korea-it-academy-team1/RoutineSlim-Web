import React from "react";
import { categoryColor, categoryLabel } from "../lib/spendingCategories";

export default function CategoryBadge({ category }) {
  const label = categoryLabel(category);
  return (
    <span className="category-badge" style={{ "--category-color": categoryColor(label) }}>
      {label}
    </span>
  );
}
