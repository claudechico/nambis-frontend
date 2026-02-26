import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import axios from 'axios';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';
import { 
  TrendingUp, 
  Clock, 
  CheckCircle,
  XCircle,
  Loader2,
  DollarSign,
  CreditCard,
  AlertCircle
} from 'lucide-react';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

interface OrderSummary {
  totalOrders: number;
  pendingOrders: number;
  processingOrders: number;
  cancelledOrders: number;
  completedOrders: number;
  recentOrders: any[];
}

interface PaymentSummary {
  total_expected: number;
  total_paid: number;
  total_remaining: number;
  payment_status_breakdown: {
    paid: number;
    partial: number;
    unpaid: number;
  };
}

const CustomerDashboard = () => {
  const navigate = useNavigate();
  const token = useSelector((state: any) => state.auth.token);
  const authData = useSelector((state: any) => state.auth.data);
  const customerData = authData?.data || authData;
  const [summary, setSummary] = useState<OrderSummary>({
    totalOrders: 0,
    pendingOrders: 0,
    processingOrders: 0,
    cancelledOrders: 0,
    completedOrders: 0,
    recentOrders: []
  });
  const [paymentSummary, setPaymentSummary] = useState<PaymentSummary>({
    total_expected: 0,
    total_paid: 0,
    total_remaining: 0,
    payment_status_breakdown: { paid: 0, partial: 0, unpaid: 0 }
  });
  const [loading, setLoading] = useState(true);
  const [volumeByMonth, setVolumeByMonth] = useState<any>(null);

  useEffect(() => {
    const fetchSummary = async () => {
      if (!token) return;

      try {
        // Fetch order summary
        const orderResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders/customer/summary`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        // Fetch payment summary from customer dashboard endpoint
        const paymentResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/customer/dashboard`, {
          headers: { Authorization: `Bearer ${token}` }
        });

        // Fetch volume by month data
        const volumeResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders/customer/volume-by-month`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        console.log('🎯 Customer Dashboard order data:', orderResponse.data);
        console.log('🎯 Customer Dashboard payment data:', paymentResponse.data);
        console.log('🎯 Customer Dashboard volume data:', volumeResponse.data);
        
        setVolumeByMonth(volumeResponse.data);
        
        // Process order summary - combine processed and completed orders
        const completedOrdersFromBackend = orderResponse.data.completedOrders || 0;
        const processedOrdersFromBackend = orderResponse.data.processedOrders || 0;
        const summaryData = {
          totalOrders: orderResponse.data.totalOrders || 0,
          pendingOrders: orderResponse.data.pendingOrders || 0,
          processingOrders: orderResponse.data.processingOrders || 0,
          cancelledOrders: orderResponse.data.cancelledOrders || 0,
          completedOrders: completedOrdersFromBackend + processedOrdersFromBackend, // Combine both
          recentOrders: orderResponse.data.recentOrders || []
        };
        
        // Get orders with payment details
        const orders = paymentResponse.data.orders || [];
        
        // Fetch ALL transactions to calculate balance due (fuel received from PTS)
        let allTransactions: any[] = [];
        let hasMore = true;
        let transactionOffset = 0;
        const transactionLimit = 1000;
        
        while (hasMore) {
          const transactionsResponse = await axios.get(
            `${import.meta.env.VITE_ROUTE_API_URL}/customer/transactions?limit=${transactionLimit}&offset=${transactionOffset}`, 
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const batch = transactionsResponse.data.transactions || [];
          allTransactions = [...allTransactions, ...batch];
          
          hasMore = transactionsResponse.data.pagination?.has_more || false;
          transactionOffset += transactionLimit;
          
          // Safety limit to prevent infinite loops
          if (transactionOffset > 10000) break;
        }
        
        // Calculate payment summary based on transactions (fuel received) and payments (create payment page)
        // Total fuel received from ALL transactions (from PTS)
        const totalFuelReceived = allTransactions.reduce((sum: number, transaction: any) => sum + (parseFloat(transaction.amount?.toString()) || 0), 0);
        
        // Total paid from payments table (create payment page only)
        const totalPaidFromPayments = orders.reduce((sum: number, order: any) => sum + (parseFloat(order.payments_paid?.toString()) || 0), 0);
        
        // Balance Due = All Transactions (Fuel Received from PTS) - All Payments Made
        const balanceDue = totalFuelReceived - totalPaidFromPayments;
        
        console.log('💰 Dashboard Balance Due Calculation:');
        console.log('  - Total Fuel Received (from ALL transactions):', totalFuelReceived);
        console.log('  - Total Paid (from payments):', totalPaidFromPayments);
        console.log('  - Balance Due:', balanceDue);
        
        // Calculate payment status breakdown based on payments from create payment page
        let paidCount = 0;
        let partialCount = 0;
        let unpaidCount = 0;
        
        orders.forEach((order: any) => {
          const orderTransactions = allTransactions.filter((t: any) => t.order_id === order.order_id);
          const orderFuelReceived = orderTransactions.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString()) || 0), 0);
          const paymentsPaid = parseFloat(order.payments_paid?.toString() || '0');
          
          if (paymentsPaid >= orderFuelReceived && paymentsPaid > 0 && orderFuelReceived > 0) {
            paidCount++;
          } else if (paymentsPaid > 0 && paymentsPaid < orderFuelReceived) {
            partialCount++;
          } else if (paymentsPaid === 0 && orderFuelReceived > 0) {
            unpaidCount++;
          }
        });
        
        // Process payment summary
        const paymentData = {
          total_expected: totalFuelReceived, // Total Amount = Fuel Received from transactions
          total_paid: totalPaidFromPayments, // Paid = Payments from create payment page
          total_remaining: balanceDue, // Balance = Fuel Received - Payments Made
          payment_status_breakdown: { 
            paid: paidCount, 
            partial: partialCount, 
            unpaid: unpaidCount 
          }
        };
        
        setSummary(summaryData);
        setPaymentSummary(paymentData);
      } catch (error) {
        console.error('Error fetching summary:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [token]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <span className="ml-2 text-gray-600">Loading dashboard...</span>
      </div>
    );
  }

  // Prepare data for charts - calculate total volume by status
  const calculateVolumeByStatus = () => {
    if (!volumeByMonth || !volumeByMonth.data) {
      return {
        pending: 0,
        active: 0,
        processing: 0,
        completed: 0,
        cancelled: 0
      };
    }

    const totals: Record<string, number> = { pending: 0, active: 0, processing: 0, completed: 0, cancelled: 0 };
    
    Object.values(volumeByMonth.data).forEach((monthData: any) => {
      totals.pending += monthData.pending || 0;
      totals.active += monthData.active || 0;
      totals.processing += monthData.processing || 0;
      // Combine both 'completed' and 'processed' from backend as 'completed'
      totals.completed += (monthData.completed || 0) + (monthData.processed || 0);
      totals.cancelled += monthData.cancelled || 0;
    });

    return totals;
  };

  const volumeTotals = calculateVolumeByStatus();

  const orderStatusData = {
    labels: ['Pending', 'Active', 'Processing', 'Completed', 'Cancelled'],
    datasets: [
      {
        data: [
          volumeTotals.pending,
          volumeTotals.active,
          volumeTotals.processing,
          volumeTotals.completed,
          volumeTotals.cancelled
        ],
        backgroundColor: [
          '#FDE047', // Yellow for pending
          '#3B82F6', // Blue for active
          '#8B5CF6', // Purple for processing
          '#10B981', // Green for completed
          '#EF4444'  // Red for cancelled
        ],
        borderWidth: 2,
        borderColor: '#ffffff'
      }
    ]
  };

  // Line chart data for order volume trends by month
  const orderTrendData = volumeByMonth ? {
    labels: volumeByMonth.labels || [],
    datasets: [
      {
        label: 'Pending (Liters)',
        data: volumeByMonth.labels?.map((month: string) => volumeByMonth.data[month]?.pending || 0) || [],
        borderColor: '#FDE047',
        backgroundColor: 'rgba(253, 224, 71, 0.1)',
        tension: 0.4,
        fill: true
      },
      {
        label: 'Active (Liters)',
        data: volumeByMonth.labels?.map((month: string) => volumeByMonth.data[month]?.active || 0) || [],
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4,
        fill: true
      },
      {
        label: 'Processing (Liters)',
        data: volumeByMonth.labels?.map((month: string) => volumeByMonth.data[month]?.processing || 0) || [],
        borderColor: '#8B5CF6',
        backgroundColor: 'rgba(139, 92, 246, 0.1)',
        tension: 0.4,
        fill: true
      },
      {
        label: 'Completed (Liters)',
        data: volumeByMonth.labels?.map((month: string) => volumeByMonth.data[month]?.completed || volumeByMonth.data[month]?.processed || 0) || [],
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        tension: 0.4,
        fill: true
      },
      {
        label: 'Cancelled (Liters)',
        data: volumeByMonth.labels?.map((month: string) => volumeByMonth.data[month]?.cancelled || 0) || [],
        borderColor: '#EF4444',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        tension: 0.4,
        fill: true
      }
    ]
  } : {
    labels: [],
    datasets: []
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          callback: function(value: any) {
            return value + 'L';
          }
        },
        title: {
          display: true,
          text: 'Volume (Liters)'
        }
      }
    }
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
      },
    },
  };

  return (
    <div className="space-y-8 animate-fade-in-up">
      {/* Enhanced Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mt-6">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold gradient-text mb-2">My Dashboard</h1>
          <p className="text-gray-600 font-medium">Welcome back! Here's your business overview</p>
        </div>
        <div className="flex items-center gap-3 px-4 py-2 bg-white/80 backdrop-blur-sm rounded-xl shadow-md border border-gray-200/50">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <span className="text-sm font-semibold text-gray-700">
            Updated: {new Date().toLocaleTimeString()}
          </span>
        </div>
      </div>

      {/* Enhanced Customer Details Card */}
      {customerData && (
        <div className="card-elevated p-8 animate-scale-in animation-delay-200">
          <div className="section-header">
            <h2 className="section-title flex items-center">
              <div className="w-1 h-8 bg-gradient-to-b from-primary-600 to-primary-700 rounded-full mr-4"></div>
              Customer Information
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-4 bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200/50 hover:border-primary-300 transition-all duration-300 hover:shadow-md">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Customer Name</p>
              <p className="text-xl font-extrabold text-gray-900">{customerData.customer_name || 'N/A'}</p>
            </div>
            <div className="p-4 bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200/50 hover:border-primary-300 transition-all duration-300 hover:shadow-md">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">TIN Number</p>
              <p className="text-xl font-extrabold text-gray-900">{customerData.customer_tin || 'N/A'}</p>
            </div>
            <div className="p-4 bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200/50 hover:border-primary-300 transition-all duration-300 hover:shadow-md">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Location</p>
              <p className="text-xl font-extrabold text-gray-900">{customerData.location || 'N/A'}</p>
            </div>
            {customerData.discount_rate !== undefined && (
              <div className="p-4 bg-gradient-to-br from-primary-50 to-primary-100/50 rounded-xl border-2 border-primary-200 hover:border-primary-400 transition-all duration-300 hover:shadow-lg">
                <p className="text-xs font-bold text-primary-700 uppercase tracking-wider mb-2">Discount Rate</p>
                <p className="text-xl font-extrabold text-primary-900">{Number(customerData.discount_rate).toFixed(2)}%</p>
              </div>
            )}
            {customerData.credit !== undefined && (
              <div>
                <p className="text-sm font-medium text-gray-500">Credit Balance</p>
                <p className="text-lg font-semibold text-gray-900">
                  TZS {Number(customerData.credit).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
              </div>
            )}
            <div>
              <p className="text-sm font-medium text-gray-500">Status</p>
              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                customerData.status === 'active' 
                  ? 'bg-green-100 text-green-800' 
                  : 'bg-red-100 text-red-800'
              }`}>
                {customerData.status || 'N/A'}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Stats Grid - Order Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <TrendingUp className="h-8 w-8 text-blue-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Total Orders</p>
              <p className="text-2xl font-semibold text-gray-900">{summary.totalOrders}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <Clock className="h-8 w-8 text-yellow-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Pending</p>
              <p className="text-2xl font-semibold text-gray-900">{summary.pendingOrders}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <Loader2 className="h-8 w-8 text-blue-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Processing</p>
              <p className="text-2xl font-semibold text-gray-900">{summary.processingOrders}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <CheckCircle className="h-8 w-8 text-green-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Completed</p>
              <p className="text-2xl font-semibold text-gray-900">{summary.completedOrders}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <XCircle className="h-8 w-8 text-red-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Cancelled</p>
              <p className="text-2xl font-semibold text-gray-900">{summary.cancelledOrders}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Summary Section */}
      <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-blue-800 rounded-2xl shadow-2xl p-8 text-white relative overflow-hidden animate-fade-in-up">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full -ml-24 -mb-24 blur-3xl"></div>
        <div className="relative z-10">
          <h2 className="text-2xl font-extrabold mb-6 flex items-center">
            <div className="p-2 bg-white/20 rounded-xl mr-3 backdrop-blur-sm">
              <DollarSign className="h-6 w-6" />
            </div>
            Payment Summary
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="glass bg-white/15 rounded-xl p-5 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-all duration-300 hover:scale-105">
              <p className="text-sm font-semibold text-blue-100 mb-2 uppercase tracking-wider">Total Amount</p>
              <p className="text-3xl font-extrabold">TZS {paymentSummary.total_expected.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="glass bg-white/15 rounded-xl p-5 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-all duration-300 hover:scale-105">
              <p className="text-sm font-semibold text-blue-100 mb-2 flex items-center uppercase tracking-wider">
                <CreditCard className="h-4 w-4 mr-1.5" /> Paid
              </p>
              <p className="text-3xl font-extrabold text-green-300">TZS {paymentSummary.total_paid.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="glass bg-white/15 rounded-xl p-5 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-all duration-300 hover:scale-105">
              <p className="text-sm font-semibold text-blue-100 mb-2 flex items-center uppercase tracking-wider">
                <AlertCircle className="h-4 w-4 mr-1.5" /> Balance
              </p>
              <p className="text-3xl font-extrabold text-yellow-300">TZS {paymentSummary.total_remaining.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
            </div>
            <div className="glass bg-white/15 rounded-xl p-5 backdrop-blur-md border border-white/20 hover:bg-white/20 transition-all duration-300 hover:scale-105">
              <p className="text-sm font-semibold text-blue-100 mb-3 uppercase tracking-wider">Payment Status</p>
              <div className="flex flex-col gap-2">
                <span className="bg-green-500/90 px-3 py-1.5 rounded-lg text-xs font-bold backdrop-blur-sm border border-green-400/50">Paid: {paymentSummary.payment_status_breakdown.paid}</span>
                <span className="bg-yellow-500/90 px-3 py-1.5 rounded-lg text-xs font-bold backdrop-blur-sm border border-yellow-400/50">Partial: {paymentSummary.payment_status_breakdown.partial}</span>
                <span className="bg-red-500/90 px-3 py-1.5 rounded-lg text-xs font-bold backdrop-blur-sm border border-red-400/50">Unpaid: {paymentSummary.payment_status_breakdown.unpaid}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section - Medium sized */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Line Chart - Order Volume Trends by Month */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Order Status Volume Trends (Last 12 Months)</h2>
          <div style={{ height: '300px' }}>
            {volumeByMonth && volumeByMonth.labels?.length > 0 ? (
              <Line data={orderTrendData} options={chartOptions} />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">
                No volume data available
              </div>
            )}
          </div>
        </div>

        {/* Doughnut Chart - Order Status Volume Distribution */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Order Status Volume Distribution (Liters)</h2>
          <div style={{ height: '300px' }}>
            <Doughnut data={orderStatusData} options={doughnutOptions} />
          </div>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-800">Recent Orders (Limited to 5)</h2>
          </div>
          <div className="space-y-4">
            {summary.recentOrders.length === 0 ? (
              <p className="text-gray-500 text-center py-8">No recent orders found</p>
            ) : (
              summary.recentOrders.slice(0, 5).map((order) => (
                <div key={order.order_id} className="flex items-center justify-between border-b pb-4">
                  <div className="flex items-center space-x-4">
                    <div className="flex-shrink-0">
                      {order.status_description === 'completed' && <CheckCircle className="h-5 w-5 text-green-600" />}
                      {order.status_description === 'pending' && <Clock className="h-5 w-5 text-yellow-600" />}
                      {order.status_description === 'processing' && <Loader2 className="h-5 w-5 text-blue-600" />}
                      {order.status_description === 'cancelled' && <XCircle className="h-5 w-5 text-red-600" />}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        Order #{order.order_id} - {order.batch_number}
                      </p>
                      <p className="text-sm text-gray-500">
                        {order.product_name} - Volume: {Number(order.volume) % 1 === 0 ? Number(order.volume).toString() : Number(order.volume).toFixed(2)}L
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex flex-col items-end">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        order.status_description === 'completed' ? 'bg-green-100 text-green-800' :
                        order.status_description === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                        order.status_description === 'active' ? 'bg-blue-100 text-blue-800' :
                        order.status_description === 'processing' ? 'bg-purple-100 text-purple-800' :
                        order.status_description === 'processed' ? 'bg-green-100 text-green-800' :
                        order.status_description === 'cancelled' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {order.status_description === 'active' ? 'Active' : 
                         order.status_description === 'processing' ? 'Processing' :
                         order.status_description === 'processed' ? 'Completed' :
                         order.status_description === 'completed' ? 'Completed' :
                         order.status_description}
                      </span>
                      {/* Payment status badge */}
                      {order.paid_amount > 0 && (
                        <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full mt-1 ${
                          order.remaining_amount <= 0 ? 'bg-green-100 text-green-800' :
                          order.paid_amount > 0 ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {order.remaining_amount <= 0 ? 'Paid' : 
                           order.paid_amount > 0 ? `Paid: TZS ${parseFloat(order.paid_amount).toLocaleString()}` : 'Unpaid'}
                        </span>
                      )}
                      <p className="text-sm text-gray-500 mt-1">
                        {new Date(order.order_date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustomerDashboard;
