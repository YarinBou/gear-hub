import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, ClipboardList, Crosshair, History, PenLine, Printer, Undo2, UserRound } from "lucide-react";
import { companyContext } from "@/lib/context";
import { NoDeploymentCard, ReadOnlyWhenClosed } from "@/components/deployment-gate";
import { getPlatoons } from "@/lib/queries/platoons";
import { describeGap, kitReadiness, returnCheckLines, returnGaps, returnRestLines, signatureCoverage, STOCK_CHECK_LABELS, stockCheckState } from "@/lib/kit";
import { getKit, getKitNeighbours, getSoldiersWithKit, getWeaponOptions, getKitSlots } from "@/lib/queries/kits";
import { getSoldierOptions } from "@/lib/queries/soldiers";
import { formatDateTime, formatDaysAgo } from "@/lib/utils";
import { BackLink } from "@/components/layout/back-link";
import { PlatoonBadge } from "@/components/platoon-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AssignKitForm, KitPakalForm, SwapKitNumberForm, WeaponForm } from "./kit-forms";
import { PakalBadge } from "@/components/pakal-badge";
import { applyKitView, kitViewQuery, parseKitView, type KitView } from "@/lib/kit-filters";
import { isCompanyAdmin } from "@/lib/roles";
import { getPakals, listKits } from "@/lib/queries/kits";
import { KitChecklist } from "./kit-checklist";
import { SignaturePad } from "./signature-pad";
import { KitReturn } from "./kit-return";

export const metadata: Metadata = { title: "ערכה אישית" };


export default async function KitPage({ params, searchParams }: PageProps<"/kits/[kitNumber]">) {
  const { user, deployment } = await companyContext();
  if (!deployment) return <NoDeploymentCard what="ערכות אישיות והחתמות" />;
  const [{ kitNumber: raw }, sp] = await Promise.all([params, searchParams]);
  const kitNumber = Number(raw);
  const slots = await getKitSlots();
  if (!Number.isInteger(kitNumber) || kitNumber < 1 || kitNumber > slots) notFound();
  // The grid's view (platoon / filter / פק"ל) comes along, so ‹ › walk the same kits it showed:
  // /kits/12?platoon=<id>&filter=checked&pakal=<id>
  const parsed = parseKitView(sp);
  const platoon = (await getPlatoons()).find((p) => p.id === parsed.platoon)?.id;
  const view = { ...parsed, platoon };

  const kit = await getKit(kitNumber);
  const soldierId = kit?.soldierId ?? null;
  const [allSoldiers, withKit, weapons, nav] = await Promise.all([
    getSoldierOptions(),
    getSoldiersWithKit(kitNumber),
    getWeaponOptions(soldierId, kit?.personalWeaponId ?? null),
    view.filter || view.pakal
      ? filteredNeighbours(kitNumber, view)
      : platoon
        ? getKitNeighbours(kitNumber, platoon)
        : // No filter: step through every kit number, issued or not.
          { prev: kitNumber > 1 ? kitNumber - 1 : null, next: kitNumber < slots ? kitNumber + 1 : null },
  ]);
  const assignable = allSoldiers.filter((s) => !withKit.has(s.id));
  const isAdmin = isCompanyAdmin(user.role);
  const pakals = isAdmin ? await getPakals() : [];

  const lines = kit?.lines ?? [];
  const readiness = kit ? kitReadiness(lines) : 0;
  const issued = !!kit?.soldier;
  const stock = stockCheckState({ contentsCheckedAt: kit?.contentsCheckedAt ?? null, returned: (kit?._count.returns ?? 0) > 0 });
  const coverage = kit?.signedAt ? signatureCoverage(lines) : null;
  const navHref = (n: number) => `/kits/${n}${kitViewQuery(view)}`;

  return (
    <ReadOnlyWhenClosed>
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <BackLink href={`/kits${kitViewQuery(view)}`} label="כל הערכות" />
          {/* Walk through the kits (all of them, or the filtered view's) — RTL: previous is on the right */}
          <nav aria-label="מעבר בין ערכות" className="flex items-center gap-1">
            <Button asChild={!!nav.prev} variant="outline" size="sm" disabled={!nav.prev}>
              {nav.prev ? (
                <Link href={navHref(nav.prev)} aria-label={`ערכה קודמת (${nav.prev})`}>
                  <ChevronRight />
                  {nav.prev}
                </Link>
              ) : (
                <span>
                  <ChevronRight />
                </span>
              )}
            </Button>
            <Button asChild={!!nav.next} variant="outline" size="sm" disabled={!nav.next}>
              {nav.next ? (
                <Link href={navHref(nav.next)} aria-label={`ערכה הבאה (${nav.next})`}>
                  {nav.next}
                  <ChevronLeft />
                </Link>
              ) : (
                <span>
                  <ChevronLeft />
                </span>
              )}
            </Button>
          </nav>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
              ערכה {kitNumber}
              <PakalBadge pakal={kit?.pakal} className="text-sm" />
              {issued ? (
                kit?.signedAt ? (
                  <Badge variant="success">הוחתם</Badge>
                ) : (
                  <Badge variant="warning">טרם הוחתם</Badge>
                )
              ) : (
                <Badge variant={stock === "checked" ? "success" : stock === "partial" ? "warning" : "secondary"}>
                  {stock === "unchecked" ? "לא הונפקה · לא נבדק" : STOCK_CHECK_LABELS[stock]}
                </Badge>
              )}
            </h1>
            <p className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
              {kit?.soldier ? (
                <>
                  <Link href={`/roster/${kit.soldier.id}`} className="text-foreground font-medium hover:underline">
                    {kit.soldier.name}
                  </Link>
                  <PlatoonBadge platoon={kit.soldier.platoon} />
                </>
              ) : (
                "הערכה במלאי הפלוגה"
              )}
              {issued
                ? ` · ${readiness}% מלאה · ${kit?.lastInspectedAt ? `מסדר אחרון ${formatDaysAgo(kit.lastInspectedAt)}` : "טרם בוצע מסדר"}`
                : kit?.contentsCheckedAt
                  ? ` · תכולה נבדקה ${formatDaysAgo(kit.contentsCheckedAt)}${kit.contentsCheckedBy ? ` (${kit.contentsCheckedBy.name})` : ""}`
                  : stock === "partial"
                    ? " · זוכה, אבל הלוחם לא היה חתום על כל התיק — יש לבצע בדיקת תכולה"
                    : " · התיק לא נבדק — יש לבצע בדיקת תכולה"}
            </p>
            {coverage && coverage.signed < coverage.total && (
              <p className="text-warning-foreground dark:text-warning mt-1 text-sm font-medium">
                חתימה חלקית: הלוחם חתום על {coverage.signed} מתוך {coverage.total} פריטים — שאר התיק לא נבדק בהחתמה
              </p>
            )}
          </div>
          {issued && (
            <Button asChild variant="outline">
              <Link href={`/kits/${kitNumber}/sheet`}>
                <Printer />
                טופס החתמה
              </Link>
            </Button>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-5">
          <Card className="min-w-0 lg:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="size-4" /> רשימת ציוד
              </CardTitle>
              <CardDescription>הקשה על פריט מחליפה בין קיים לחסר ונשמרת מיד</CardDescription>
            </CardHeader>
            <CardContent>
              <KitChecklist
                key={kitNumber}
                kitNumber={kitNumber}
                lines={lines}
                issued={issued}
                canCheck={!deployment.readOnly}
                checkedAt={kit?.contentsCheckedAt ?? null}
                signed={!!kit?.signedAt}
              />
            </CardContent>
          </Card>

          <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserRound className="size-4" /> שיוך ללוחם
                </CardTitle>
              </CardHeader>
              <CardContent>
                <AssignKitForm
                  key={soldierId ?? "none"}
                  kitNumber={kitNumber}
                  soldiers={assignable}
                  currentSoldierId={soldierId}
                />
                {isAdmin && !deployment.readOnly && (
                  <div className="mt-4 border-t pt-4">
                    <KitPakalForm key={kit?.pakal?.id ?? "none"} kitNumber={kitNumber} current={kit?.pakal?.id ?? null} pakals={pakals} />
                    <div className="mt-4">
                      <SwapKitNumberForm key={kitNumber} kitNumber={kitNumber} maxNumber={slots} />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Crosshair className="size-4" /> נשק אישי
                </CardTitle>
                {!issued && <CardDescription>יש לשייך את הערכה ללוחם תחילה</CardDescription>}
              </CardHeader>
              <CardContent>
                <WeaponForm
                  key={soldierId ?? "none"}
                  kitNumber={kitNumber}
                  options={weapons}
                  disabled={!issued}
                  current={{
                    rifleType: kit?.rifleType ?? null,
                    personalWeaponId: kit?.personalWeaponId ?? null,
                  }}
                />
              </CardContent>
            </Card>

            {issued && kit?.soldier && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <PenLine className="size-4" /> החתמת הלוחם
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SignaturePad
                    key={kit.signedAt?.toISOString() ?? "unsigned"}
                    kitNumber={kitNumber}
                    soldierName={kit.soldier.name}
                    signature={
                      kit.signatureData && kit.signedAt
                        ? { data: kit.signatureData, signedAt: formatDateTime(kit.signedAt), signedBy: kit.signedBy?.name ?? null }
                        : null
                    }
                  />
                </CardContent>
              </Card>
            )}

            {issued && kit?.soldier && !deployment.readOnly && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Undo2 className="size-4" /> זיכוי ערכה
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <KitReturn
                    key={kit.soldier.id}
                    kitNumber={kitNumber}
                    soldierId={kit.soldier.id}
                    soldierName={kit.soldier.name}
                    hasWeapon={!!kit.personalWeaponId}
                    lines={returnCheckLines(lines)}
                    rest={returnRestLines(lines)}
                  />
                </CardContent>
              </Card>
            )}

            {!!kit?.returns.length && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Undo2 className="size-4" /> היסטוריית זיכויים
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="divide-y text-sm">
                    {kit.returns.map((r) => {
                      const gaps = returnGaps(r.lines);
                      return (
                        <li key={r.id} className="flex flex-col gap-0.5 py-2">
                          <p className="text-muted-foreground text-xs">
                            {formatDateTime(r.createdAt)}
                            {r.performedBy && ` · ${r.performedBy.name}`}
                          </p>
                          <p className="font-medium">
                            {r.soldierId ? (
                              <Link href={`/roster/${r.soldierId}`} className="hover:underline">
                                {r.soldierName}
                              </Link>
                            ) : (
                              r.soldierName
                            )}
                            {gaps.length === 0 ? (
                              <span className="text-success"> · הכל חזר</span>
                            ) : (
                              <span className="text-danger"> · {gaps.length === 1 ? "פער אחד" : `${gaps.length} פערים`}</span>
                            )}
                          </p>
                          {gaps.length > 0 && (
                            <ul className="text-sm">
                              {gaps.map((g, i) => (
                                <li key={i}>
                                  <span className="text-danger">{describeGap(g)}</span>
                                  {g.note && <span className="text-muted-foreground"> — {g.note}</span>}
                                </li>
                              ))}
                            </ul>
                          )}
                          {r.note && <p className="text-muted-foreground">&quot;{r.note}&quot;</p>}
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="size-4" /> היסטוריית מסדרים ובדיקות
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!kit?.inspections.length ? (
                  <p className="text-muted-foreground text-sm">טרם בוצע מסדר או בדיקת תכולה</p>
                ) : (
                  <ul className="divide-y text-sm">
                    {kit.inspections.map((ins) => (
                      <li key={ins.id} className="py-2">
                        <p className="text-muted-foreground text-xs">
                          {ins.fullCheck && <span className="text-foreground font-medium">בדיקת תכולה · </span>}
                          {formatDateTime(ins.createdAt)}
                          {ins.performedBy && ` · ${ins.performedBy.name}`}
                        </p>
                        {ins.missingItems.length === 0 ? (
                          <p className="text-success font-medium">ערכה מלאה</p>
                        ) : (
                          <p>
                            <span className="text-danger font-medium">חסרים: </span>
                            {ins.missingItems.join(", ")}
                          </p>
                        )}
                        {ins.note && <p className="text-muted-foreground">&quot;{ins.note}&quot;</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </ReadOnlyWhenClosed>
  );
}

/** Previous / next kit among those the grid's filtered view shows (by kit number). */
async function filteredNeighbours(kitNumber: number, view: KitView) {
  const numbers = applyKitView(await listKits(), view).map((k) => k.kitNumber);
  return {
    prev: numbers.filter((n) => n < kitNumber).at(-1) ?? null,
    next: numbers.find((n) => n > kitNumber) ?? null,
  };
}
