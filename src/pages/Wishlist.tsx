import { Link } from "react-router-dom";
import PageHeading from "@/components/layout/PageHeading";
import ProductGrid, { ProductGridSkeleton } from "@/components/shop/ProductGrid";
import StatusMessage from "@/components/shop/StatusMessage";
import { useWishlist } from "@/context/WishlistContext";
import { useProducts } from "@/hooks/useCatalog";

const Wishlist = () => {
  const { ids } = useWishlist();
  const { data: products = [], isLoading } = useProducts();
  const saved = ids.map((id) => products.find((p) => p._id === id)).filter((p) => p !== undefined);

  return (
    <>
      <PageHeading title="Wishlist" subtitle="The pieces you love" />
      <section className="mx-auto max-w-[1010px] px-5 py-12 md:px-6">
        {isLoading ? (
          <ProductGridSkeleton count={3} />
        ) : saved.length === 0 ? (
          <StatusMessage
            title="Your wishlist is empty"
            action={
              <Link to="/shop" className="btn-shiny">
                Discover pieces
              </Link>
            }
          >
            Tap the heart on any piece to save it here.
          </StatusMessage>
        ) : (
          <ProductGrid products={saved} />
        )}
      </section>
    </>
  );
};

export default Wishlist;
