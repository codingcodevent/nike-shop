import { LayoutGrid, Tag } from "lucide-react";

interface BrandIconProps {
  slug: string;
  className?: string;
}

export function BrandIcon({ slug, className = "h-5 w-7" }: BrandIconProps) {
  switch (slug) {
    case "all":
      return <LayoutGrid className="h-5 w-5" aria-hidden="true" />;
    case "nike":
      return (
        <svg className={className} viewBox="0 0 48 24" fill="currentColor" aria-hidden="true">
          <path d="M46.5 4.2C36.8 11.4 20.8 18.9 12.1 18.9c-4.2 0-6.8-2.1-6.8-5.6 0-2.5 1.3-5.3 3.4-7.8C4.4 9.2 1.2 13.7 1.2 17.5c0 4 3.1 6.3 7.9 6.3 5.5 0 13.2-2.7 37.4-19.6Z" />
        </svg>
      );
    case "adidas":
      return (
        <svg className={className} viewBox="0 0 36 24" fill="currentColor" aria-hidden="true">
          <path d="M4.5 22h5.2l-3.2-5.4-4.5 2.6L4.5 22Zm8.8 0h5.2L12.7 12l-4.5 2.6L13.3 22Zm8.9 0h5.3L18.9 7.2l-4.5 2.6L22.2 22Z" />
        </svg>
      );
    case "newbalance":
      return (
        <svg className={className} viewBox="0 0 40 24" fill="currentColor" aria-hidden="true">
          <path d="M2 19h5.6l3-9.2L14 19h5.2l4.4-14h-5.3l-2.7 8.8L12.4 5H6.5L2 19Zm21.2 0h9.4c3.3 0 5.4-1.7 6.1-4.2.5-1.8-.3-3.2-1.8-3.8 1.5-.6 2.7-1.9 3.1-3.4.6-2.3-1-3.9-4.1-3.9h-8.3L23.2 19Zm5.5-8.6.9-3h3.2c1.1 0 1.6.5 1.4 1.4-.2 1-.9 1.6-2.1 1.6h-3.4Zm-1.4 4.9 1-3.2h3.7c1.2 0 1.8.6 1.5 1.6-.3 1-1.1 1.6-2.4 1.6h-3.8Z" />
        </svg>
      );
    default:
      return <Tag className="h-5 w-5" aria-hidden="true" />;
  }
}
