import { Link } from 'react-router-dom';
import { commissions, vendors, fulfillment, returns, products } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Async, useAsync, PageHeader, Stat, Badge, money } from '../../components/ui.jsx';
import { ChartCard, BarChart, Donut, ColumnChart, compactMoney, statusData, sumBy, groupByDay } from '../../components/charts.jsx';

export default function VendorDashboard() {
  const { session } = useAuth();
  const v = session.id;
  const state = useAsync(
    () => Promise.all([
      vendors.get(v), commissions.summary(v), fulfillment.vendorShipments(v),
      returns.byVendor(v), products.list(), commissions.byVendor(v),
    ]),
    [v]
  );
  return (
    <Async state={state}>
      {([vendor, sum, ships, rets, prods, comms]) => {
        const mine = prods.filter((p) => p.vendorId === v);
        const stock = [...mine]
          .sort((a, b) => a.stockQuantity - b.stockQuantity)
          .slice(0, 8)
          .map((p) => ({ label: p.productName, value: p.stockQuantity, color: p.stockQuantity <= 5 ? '#ef4444' : '#4f46e5' }));
        const live = comms.filter((c) => c.status !== 'REVERSED');
        return (
          <>
            <PageHeader title={vendor.businessName} sub={`${vendor.city}, ${vendor.state}`}>
              <Badge value={vendor.status} />
            </PageHeader>

            <div className="grid cols-4">
              <Stat label="Total sales" value={money(sum.totalSalesAmount)} hint={`${sum.totalCommissionRecords} sold line items`} />
              <Stat label="Your earnings" value={money(sum.totalVendorEarnings)} hint="After marketplace commission" />
              <Stat label="Marketplace commission" value={money(sum.marketplaceCommissionEarned)} />
              <Stat label="Pending payout" value={money(sum.pendingVendorPayoutAmount)} hint={<Link to="/vendor/finance">Request settlement →</Link>} />
              <Stat label="In settlement" value={money(sum.inSettlementVendorPayoutAmount)} />
              <Stat label="Paid out" value={money(sum.settledVendorPayoutAmount)} />
              <Stat label="Reversed (refunds)" value={money(sum.reversedCommissionAmount)} />
              <Stat label="Products listed" value={mine.length} hint={<Link to="/vendor/products">Manage →</Link>} />
            </div>

            <div className="charts">
              <ChartCard title="Sales over time" sub="Net sales per day">
                <ColumnChart data={groupByDay(live, (c) => c.createdAt, (c) => c.netSaleAmount, 7)} format={compactMoney} />
              </ChartCard>
              <ChartCard title="Earnings breakdown" sub="Where your money is">
                <Donut
                  format={money} centerFormat={compactMoney} centerLabel="Earnings"
                  data={[
                    { label: 'Pending payout', value: sum.pendingVendorPayoutAmount, color: '#f59e0b' },
                    { label: 'In settlement', value: sum.inSettlementVendorPayoutAmount, color: '#0ea5e9' },
                    { label: 'Paid out', value: sum.settledVendorPayoutAmount, color: '#16a34a' },
                    { label: 'Reversed', value: sum.reversedCommissionAmount, color: '#ef4444' },
                  ]}
                />
              </ChartCard>
              <ChartCard title="Top products" sub="By net sales">
                <BarChart data={sumBy(live, (c) => c.productName, (c) => c.netSaleAmount, 6)} format={compactMoney} />
              </ChartCard>
              <ChartCard title="Stock levels" sub="Lowest first. Red = 5 or less">
                <BarChart data={stock} />
              </ChartCard>
              <ChartCard title="Shipments" sub="By status">
                <Donut data={statusData(ships)} centerLabel="Shipments" />
              </ChartCard>
              <ChartCard title="Returns" sub="By status">
                <Donut data={statusData(rets)} centerLabel="Returns" />
              </ChartCard>
            </div>

            <div className="grid cols-2" style={{ marginTop: '1.1rem' }}>
              <div className="card">
                <h2>To do: shipments</h2>
                <div className="stack">
                  <div className="row between"><span>Waiting to pack</span><b>{ships.filter((s) => s.status === 'PROCESSING').length}</b></div>
                  <div className="row between"><span>Packed, ready to dispatch</span><b>{ships.filter((s) => s.status === 'PACKED').length}</b></div>
                  <Link className="btn sm" to="/vendor/shipments">Open shipments</Link>
                </div>
              </div>
              <div className="card">
                <h2>To do: returns</h2>
                <div className="stack">
                  <div className="row between"><span>Awaiting your decision</span><b>{rets.filter((r) => r.status === 'REQUESTED').length}</b></div>
                  <div className="row between"><span>Approved, awaiting item</span><b>{rets.filter((r) => r.status === 'APPROVED').length}</b></div>
                  <Link className="btn sm" to="/vendor/returns">Open returns</Link>
                </div>
              </div>
            </div>
          </>
        );
      }}
    </Async>
  );
}