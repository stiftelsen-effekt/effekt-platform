/**
 * Changing a gift card product's price per unit (e.g. per child). The website's total and the
 * {pris} in the product's price label follow at once; gift cards already bought keep their amount.
 */
import { TagIcon } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/domain/confirm-dialog";
import { Money } from "@/components/domain/format";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MoneyInput } from "@/features/donations/donation-fields";
import { moneyInputError, moneyToApi, parseMoneyInput } from "@/features/donations/form";
import { formatMoney } from "@/lib/format";
import { compareMoney } from "@/lib/money";

export type GiftcardProductPrice = {
  slug: string;
  name: string;
  active: boolean;
  /** Kroner as a decimal string */
  unitPrice: string;
  unitSingular: string;
};

export function UnitPriceDialog({
  products,
  onConfirm,
}: {
  products: GiftcardProductPrice[];
  onConfirm: (slug: string, unitPrice: number) => Promise<unknown>;
}) {
  const [slug, setSlug] = useState("");
  const [text, setText] = useState("");
  const product = products.find((p) => p.slug === slug);
  const price = parseMoneyInput(text);
  const valid = price !== null && compareMoney(price, 0) > 0;
  const same = valid && product !== undefined && compareMoney(price, product.unitPrice) === 0;
  const error =
    text.trim() === "" ? undefined : same ? "That's the current price" : moneyInputError(text);

  return (
    <ConfirmDialog
      onOpenChange={(next) => {
        if (!next) return;
        const first = products.find((p) => p.active) ?? products[0];
        setSlug(first?.slug ?? "");
        setText("");
      }}
      trigger={
        <Button disabled={products.length === 0}>
          <TagIcon />
          Change price…
        </Button>
      }
      title={
        product
          ? `Change the price per ${product.unitSingular} of ${product.name}?`
          : "Change price?"
      }
      consequences={[
        product && (
          <span key="price">
            <span className="text-muted-foreground">Price per {product.unitSingular}:</span>{" "}
            <span className="num">
              <Money value={product.unitPrice} />
            </span>{" "}
            →{" "}
            <strong className="num font-semibold">
              {valid && !same ? <Money value={price} /> : "…"}
            </strong>
          </span>
        ),
        "New purchases on the website use the new price at once, in the total and in {pris} in the price label.",
        "Gift cards already bought keep the amount they were bought for.",
      ].filter(Boolean)}
      confirmLabel={valid && !same ? `Change to ${formatMoney(price)}` : "Change price"}
      disabled={!product || !valid || same}
      onConfirm={() => onConfirm(slug, moneyToApi(price!))}
    >
      <div className="grid gap-4">
        <Field label="Product">
          <Select value={slug} onValueChange={(next) => setSlug(next)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {products.map((p) => (
                <SelectItem key={p.slug} value={p.slug}>
                  {p.name}
                  {p.active ? "" : " (inactive)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field
          label={product ? `New price per ${product.unitSingular}` : "New price"}
          error={error}
        >
          <MoneyInput value={text} onChange={setText} className="relative max-w-48" />
        </Field>
      </div>
    </ConfirmDialog>
  );
}
