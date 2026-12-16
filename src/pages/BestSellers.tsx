import { Navigate } from "react-router-dom";

/** Kept for old links: best sellers now live in the shop as a filter. */
const BestSellers = () => <Navigate to="/shop?filter=best" replace />;

export default BestSellers;
