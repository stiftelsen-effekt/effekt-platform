import { TaxUnit } from "../../../../../models";
import { useMainLocale } from "../../../../../context/MainLocaleContext";
import { getFormattingLocale, thousandize } from "../../../../../util/formatting";
import { toNumber } from "../../../../../util/decimal";
import { deductionSummary } from "./taxDeductions";
import style from "./TaxUnitMobileDetails.module.scss";

/** The expanded tax unit on mobile: the same per-year breakdown as the desktop list. */
export const TaxUnitMobileDetails: React.FC<{
  taxUnit: TaxUnit;
  numberOfDonationsLabel: string;
  sumDonationsLabel: string;
  sumTaxDeductionsLabel: string;
  sumTaxBenefitLabel: string;
}> = ({
  taxUnit,
  numberOfDonationsLabel,
  sumDonationsLabel,
  sumTaxDeductionsLabel,
  sumTaxBenefitLabel,
}) => {
  const mainLocale = useMainLocale();
  const locale = getFormattingLocale(mainLocale);
  // Danish says "I alt" where Norwegian and Swedish say "Totalt"
  const totalLabel = mainLocale === "dk" ? "I alt" : "Totalt";
  const kroner = (amount: number) => thousandize(Math.round(amount), locale) + " kr";
  const { years, totals } = deductionSummary(taxUnit);
  const count = thousandize(Math.round(toNumber(taxUnit.numDonations)), locale);

  return (
    <div className={style.details}>
      <table className={style.table} cellSpacing="0">
        {/* The API only counts donations over all years, so the count sits under the table */}
        <caption className={style.count}>
          {numberOfDonationsLabel}: {count}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              <span className={style.visuallyHidden}>År</span>
            </th>
            <th scope="col">{sumDonationsLabel}</th>
            <th scope="col">{sumTaxDeductionsLabel}</th>
            <th scope="col">{sumTaxBenefitLabel}</th>
          </tr>
        </thead>
        <tbody>
          {years.map((year) => (
            <tr key={year.year}>
              <th scope="row">{year.year}</th>
              <td>{kroner(year.sumDonations)}</td>
              <td>{kroner(year.deduction)}</td>
              <td>{kroner(year.benefit)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{totalLabel}</th>
            <td>{kroner(totals.sumDonations)}</td>
            <td>{kroner(totals.deduction)}</td>
            <td>{kroner(totals.benefit)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
