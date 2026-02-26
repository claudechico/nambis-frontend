import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import axios from 'axios';
import { RootState } from '../../store/store';
import { Tooltip } from '../../components/Tooltip';
import * as XLSX from 'xlsx';

const Reports = () => {
  const { token, role } = useSelector((state: RootState) => state.auth);
  const isSuperAdmin = role === 'super_admin';
  const canSeeTrucks = role === 'super_admin' || role === 'admin';
  const canSeePumps = role === 'super_admin';
  const [activeTab, setActiveTab] = useState<'sales' | 'trucks' | 'pumps'>('sales');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'>('daily');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Sales report data
  const [salesData, setSalesData] = useState<any>(null);
  const [truckSalesData, setTruckSalesData] = useState<any[]>([]);
  const [pumpSalesData, setPumpSalesData] = useState<any[]>([]);
  const [pumpSalesByCustomer, setPumpSalesByCustomer] = useState(false);

  // Pumps tab: pump selector and customer search
  const [selectedPumpId, setSelectedPumpId] = useState<string>('');
  const [pumpCustomerSearch, setPumpCustomerSearch] = useState('');

  // If activeTab is not allowed for current role, switch to sales
  useEffect(() => {
    if (activeTab === 'trucks' && !canSeeTrucks) setActiveTab('sales');
    else if (activeTab === 'pumps' && !canSeePumps) setActiveTab('sales');
  }, [activeTab, canSeeTrucks, canSeePumps]);

  useEffect(() => {
    if (activeTab === 'sales') fetchSalesReport();
    else if (activeTab === 'trucks') fetchTruckSales();
    else if (activeTab === 'pumps') fetchPumpSales();
  }, [activeTab, period, startDate, endDate, selectedPumpId, pumpCustomerSearch]);

  const fetchSalesReport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (startDate && endDate) {
        params.append('startDate', startDate);
        params.append('endDate', endDate);
      } else {
        params.append('period', period);
      }

      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/reports/sales?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSalesData(response.data);
    } catch (err) {
      setError('Failed to fetch sales report');
    } finally {
      setLoading(false);
    }
  };

  const fetchTruckSales = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (startDate && endDate) {
        params.append('startDate', startDate);
        params.append('endDate', endDate);
      }

      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/reports/truck-sales?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setTruckSalesData(response.data.truck_sales || []);
    } catch (err) {
      setError('Failed to fetch truck sales');
    } finally {
      setLoading(false);
    }
  };

  const fetchPumpSales = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (startDate && endDate) {
        params.append('startDate', startDate);
        params.append('endDate', endDate);
      }
      if (selectedPumpId !== undefined && selectedPumpId !== '') {
        params.append('pump_id', selectedPumpId);
      }
      if (pumpCustomerSearch.trim() !== '') {
        params.append('customer_search', pumpCustomerSearch.trim());
      }

      const response = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/reports/pump-sales?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setPumpSalesData(response.data.pump_sales || []);
      setPumpSalesByCustomer(!!response.data.by_customer);
    } catch (err) {
      setError('Failed to fetch pump sales');
    } finally {
      setLoading(false);
    }
  };


  const exportToExcel = (data: any[], filename: string) => {
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Report');
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Reports & Analytics</h1>
        <p className="text-gray-600 mt-2">Sales and performance reports</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Date Filters */}
      <div className="bg-white p-4 rounded-lg shadow mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Period</label>
            <select
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value as any);
                setStartDate('');
                setEndDate('');
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
            >
              <option value="daily">Today</option>
              <option value="weekly">This Week</option>
              <option value="monthly">This Month</option>
              <option value="yearly">This Year</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>
          {period === 'custom' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Tabs: Sales (all), Trucks (super_admin + admin), Pumps (super_admin only) */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('sales')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'sales'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Sales
          </button>
          {canSeeTrucks && (
            <button
              onClick={() => setActiveTab('trucks')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'trucks'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Trucks
            </button>
          )}
          {canSeePumps && (
            <button
              onClick={() => setActiveTab('pumps')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'pumps'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Pumps
            </button>
          )}
        </nav>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
          <p className="mt-2 text-gray-600">Loading...</p>
        </div>
      ) : (
        <>
          {/* Sales Report Tab */}
          {activeTab === 'sales' && salesData && (
            <div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Total Transactions</p>
                  <p className="text-2xl font-bold text-blue-600">{salesData.summary?.total_transactions || 0}</p>
                </div>
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Total Revenue</p>
                  <p className="text-2xl font-bold text-green-600">
                    {parseFloat(salesData.summary?.total_revenue || 0).toLocaleString()} TZS
                  </p>
                </div>
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Total Volume</p>
                  <p className="text-2xl font-bold text-purple-600">
                    {parseFloat(salesData.summary?.total_volume || 0).toFixed(2)} L
                  </p>
                </div>
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <p className="text-sm text-gray-600">Net Revenue</p>
                  <p className="text-2xl font-bold text-yellow-600">
                    {parseFloat(salesData.summary?.net_revenue || 0).toLocaleString()} TZS
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow mb-6">
                <div className="p-4 border-b flex justify-between items-center">
                  <h2 className="text-xl font-semibold">Sales by Product</h2>
                  <button
                    onClick={() => exportToExcel(salesData.sales_by_product || [], 'sales_by_product')}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    Export Excel
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transactions</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Volume (L)</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount (TZS)</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Avg Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {salesData.sales_by_product?.map((item: any, index: number) => (
                        <tr key={index}>
                          <td className="px-6 py-4 whitespace-nowrap font-medium">{item.product_name}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{item.transaction_count}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{parseFloat(item.total_volume).toFixed(2)}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{parseFloat(item.total_amount).toLocaleString()}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{parseFloat(item.avg_price).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow">
                <div className="p-4 border-b">
                  <h2 className="text-xl font-semibold">Payment Type Breakdown</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Payment Type</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Count</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount (TZS)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {salesData.payment_breakdown?.map((item: any, index: number) => (
                        <tr key={index}>
                          <td className="px-6 py-4 whitespace-nowrap">{item.payment_type || 'Unpaid'}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{item.payment_count || 0}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{parseFloat(item.total_amount || 0).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Truck Sales Tab (super_admin + admin) */}
          {activeTab === 'trucks' && canSeeTrucks && (
            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b flex justify-between items-center">
                <h2 className="text-xl font-semibold">Truck-wise Sales</h2>
                <button
                  onClick={() => exportToExcel(truckSalesData, 'truck_sales')}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  Export Excel
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Plate Number</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transactions</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Volume (L)</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount (TZS)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {truckSalesData.map((truck: any) => (
                      <tr key={truck.truck_id}>
                        <td className="px-6 py-4 whitespace-nowrap font-medium">{truck.plate_number}</td>
                        <td className="px-6 py-4 whitespace-nowrap">{truck.transaction_count}</td>
                        <td className="px-6 py-4 whitespace-nowrap">{parseFloat(truck.total_volume).toFixed(2)}</td>
                        <td className="px-6 py-4 whitespace-nowrap">{parseFloat(truck.total_amount).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Pump Sales Tab (super_admin only) */}
          {activeTab === 'pumps' && canSeePumps && (
            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-4">
                  <h2 className="text-xl font-semibold">Pump-wise Sales</h2>
                  <button
                    onClick={() => exportToExcel(pumpSalesData, 'pump_sales')}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm"
                  >
                    Export Excel
                  </button>
                </div>
                <div className="flex flex-wrap items-end gap-4 pt-2 border-t border-gray-100">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Date range (e.g. January to May)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          setPeriod('custom');
                        }}
                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                        placeholder="From"
                      />
                      <span className="text-gray-400">to</span>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => {
                          setEndDate(e.target.value);
                          setPeriod('custom');
                        }}
                        className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                        placeholder="To"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Pump number</label>
                    <select
                      value={selectedPumpId}
                      onChange={(e) => setSelectedPumpId(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    >
                      <option value="">All pumps</option>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <option key={n} value={String(n)}>Pump {n}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Search by customer</label>
                    <input
                      type="text"
                      placeholder="Customer name..."
                      value={pumpCustomerSearch}
                      onChange={(e) => setPumpCustomerSearch(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-sm min-w-[180px]"
                    />
                  </div>
                </div>
                {(startDate || endDate) && (
                  <p className="text-xs text-gray-500">
                    Showing details for {startDate && endDate ? `${startDate} to ${endDate}` : startDate ? `from ${startDate}` : `until ${endDate}`}
                    {selectedPumpId ? ` · Pump ${selectedPumpId}` : ' · All pumps'}
                    {pumpCustomerSearch.trim() ? ` · Customer: "${pumpCustomerSearch}"` : ''}
                  </p>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      {pumpSalesByCustomer ? (
                        <>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Pump ID</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transactions</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Volume (L)</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount (TZS)</th>
                        </>
                      ) : (
                        <>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Pump ID</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transactions</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Volume (L)</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount (TZS)</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {pumpSalesByCustomer
                      ? pumpSalesData.map((row: any, index: number) => (
                          <tr key={index}>
                            <td className="px-6 py-4 whitespace-nowrap font-medium">Pump {row.pump_id}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{row.customer_name || '—'}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{row.transaction_count}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{parseFloat(row.total_volume || 0).toFixed(2)}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{parseFloat(row.total_amount || 0).toLocaleString()}</td>
                          </tr>
                        ))
                      : pumpSalesData.map((pump: any, index: number) => (
                          <tr key={index}>
                            <td className="px-6 py-4 whitespace-nowrap font-medium">Pump {pump.pump_id}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{pump.transaction_count}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{parseFloat(pump.total_volume || 0).toFixed(2)}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{parseFloat(pump.total_amount || 0).toLocaleString()}</td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </>
      )}
    </div>
  );
};

export default Reports;
