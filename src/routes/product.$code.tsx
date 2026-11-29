import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2, ShoppingCart, ExternalLink } from "lucide-react";
import { ProductReport } from "@/components/ProductReport";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchProduct, ProductNotFound } from "@/lib/openfoodfacts";
import { suggestAlternatives } from "@/lib/alternatives";
import { useProfile } from "@/lib/profile";
import { buyLinks } from "@/lib/buy";

export const Route = createFileRoute("/product/$code")({
  head: () => ({
    meta: [
      { title: "Product safety report — PureLabel" },
      {
        name: "description",
        content:
          "Full ingredient breakdown, additive flags, nutrient stats and a personalised safety score for this grocery product.",
      },
      { property: "og:title", content: "Product safety report — PureLabel" },
      {
        property: "og:description",
        content: "See every ingredient, flagged additive and the overall safety rating for this product.",
      },
    ],
  }),
  component: ProductPage,
});

function ProductPage() {
  const { code } = Route.useParams();
  const { profile } = useProfile();

  const productQuery = useQuery({
    queryKey: ["product", code],
    queryFn: () => fetchProduct(code),
    retry: false,
  });

  const altQuery = useQuery({
    queryKey: ["alternatives", productQuery.data?.barcode, profile],
    queryFn: () => suggestAlternatives(productQuery.data!, profile),
    enabled: !!productQuery.data,
    retry: false,
  });

  const product = productQuery.data;

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <Button asChild variant="ghost" size="sm" className="hover-press -ml-2">
        <Link to="/scan">
          <ArrowLeft className="size-4" /> Back to scanner
        </Link>
      </Button>

      {productQuery.isPending && (
        <div className="animate-shimmer animate-fade-up mt-6 flex items-center gap-2 rounded-xl border border-border p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading product {code}…
        </div>
      )}

      {productQuery.isError && (
        <Card className="animate-pop-in mt-6 border-warn/50 bg-warn/10">
          <CardContent className="py-6">
            <p className="font-medium">
              {productQuery.error instanceof ProductNotFound
                ? `Barcode ${code} is not in the database yet`
                : "We could not reach the food database"}
            </p>
            <Button className="mt-4" variant="outline" onClick={() => productQuery.refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {product && (
        <div className="mt-4 space-y-6">
          <div className="animate-fade-up flex flex-wrap items-start gap-5">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                loading="lazy"
                decoding="async"
                width={112}
                height={112}
                className="h-28 w-28 rounded-lg border border-border bg-secondary object-contain p-2"
              />

            ) : null}
            <div className="min-w-56 flex-1">
              <p className="text-eyebrow text-muted-foreground">{product.brand || "Unbranded"}</p>
              <h1 className="animate-blur-in mt-1 text-2xl font-semibold sm:text-3xl">{product.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground tabular-nums">Barcode {product.barcode}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {buyLinks(product.name, product.brand).map((link) => (
                  <a
                    key={link.store}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover-press inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium transition-colors hover:border-primary hover:text-primary"
                  >
                    <ShoppingCart className="size-3.5" />
                    {link.store}
                    <ExternalLink className="size-3 opacity-60" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          <ProductReport
            product={product}
            profile={profile}
            alternatives={altQuery.data}
            alternativesLoading={altQuery.isFetching}
          />

          {!product.ingredientsText && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Ingredients unavailable</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Open Food Facts has no ingredient list for this pack yet, so the score is based on nutrients only.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
