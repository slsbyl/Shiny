import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AccountScope, AuthProvider } from "@/context/AuthContext";
import { CartProvider } from "@/context/CartContext";
import { WishlistProvider } from "@/context/WishlistContext";
import StoreLayout from "@/components/layout/StoreLayout";
import ScrollToTop from "@/components/layout/ScrollToTop";
import ProtectedRoute from "@/components/ProtectedRoute";
import Index from "./pages/Index";

// Everything except the home page is split into its own chunk.
const Shop = lazy(() => import("./pages/Shop"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const Cart = lazy(() => import("./pages/Cart"));
const Wishlist = lazy(() => import("./pages/Wishlist"));
const Account = lazy(() => import("./pages/Account"));
const Login = lazy(() => import("./pages/Login"));
const SignUp = lazy(() => import("./pages/SignUp"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const BestSellers = lazy(() => import("./pages/BestSellers"));
const VirtualTryOn = lazy(() => import("./pages/VirtualTryOn"));
const InfoPage = lazy(() => import("./pages/InfoPage"));
const OwnerDashboard = lazy(() => import("./pages/owner/OwnerDashboard"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <AccountScope>
              <CartProvider>
                <WishlistProvider>
                    <ScrollToTop />
                    <Routes>
                      <Route element={<StoreLayout />}>
                        <Route path="/" element={<Index />} />
                        <Route path="/shop" element={<Shop />} />
                        <Route path="/best-sellers" element={<BestSellers />} />
                        <Route path="/product/:id" element={<ProductDetail />} />
                        <Route path="/cart" element={<Cart />} />
                        <Route path="/wishlist" element={<Wishlist />} />
                        <Route path="/virtual-try-on" element={<VirtualTryOn />} />
                        <Route path="/:slug" element={<InfoPage />} />
                        <Route path="*" element={<NotFound />} />
                      </Route>
                      <Route element={<StoreLayout withShippingBand={false} />}>
                        <Route path="/login" element={<Login />} />
                        <Route path="/signup" element={<SignUp />} />
                        <Route path="/verify-email" element={<VerifyEmail />} />
                        <Route path="/unsubscribe" element={<Unsubscribe />} />
                        <Route path="/forgot-password" element={<ForgotPassword />} />
                        <Route path="/reset-password/:token" element={<ResetPassword />} />
                        <Route
                          path="/account"
                          element={
                            <ProtectedRoute>
                              <Account />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/owner"
                          element={
                            <ProtectedRoute staffOnly>
                              <OwnerDashboard />
                            </ProtectedRoute>
                          }
                        />
                      </Route>
                    </Routes>
                </WishlistProvider>
              </CartProvider>
            </AccountScope>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </MotionConfig>
  </QueryClientProvider>
);

export default App;
