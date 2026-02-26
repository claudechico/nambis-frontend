import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
} from 'chart.js';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import { 
  Users, 
  AlertCircle, 
  CheckCircle,
  XCircle,
  Loader2,
  Clock,
  TrendingUp,
  BarChart3,
  AlertTriangle,
  Info,
  Download,
  Eye,
  Printer,
  UserPlus,
  UserMinus
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { LoadingSkeleton, TableSkeleton } from '../../components/LoadingSkeleton';
import { EmptyState } from '../../components/EmptyState';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

interface AdminStats {
  totalCustomers: number;
  pendingOrders: number;
  processingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  recentOrders: any[];
  orderTrends?: any[];
  customerActivity?: {
    active_customers: number;
    new_customers: number;
    inactive_customers: number;
  };
}

interface IncompleteOrder {
  order_id: number;
  batch_number: string;
  order_volume: number | string;
  volume_remain: number | string;
  transaction_volume: number | string;
  customer_name: string;
  truck_plate: string;
  product_name: string;
  order_status: string;
  order_date: string;
}

const AdminDashboard = () => {
  const [stats, setStats] = useState<AdminStats>({
    totalCustomers: 0,
    pendingOrders: 0,
    processingOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    recentOrders: []
  });
  const [loading, setLoading] = useState(true);
  const [incompleteOrders, setIncompleteOrders] = useState<IncompleteOrder[]>([]);
  const [loadingIncomplete, setLoadingIncomplete] = useState(true);
  const [exporting, setExporting] = useState(false);

  const token = useSelector((state: RootState) => state.auth.token);

  // Export incomplete orders to Excel
  const exportIncompleteOrders = () => {
    try {
      setExporting(true);
      const exportData = incompleteOrders.map(order => ({
        'Order ID': order.order_id,
        'Batch Number': order.batch_number,
        'Customer': order.customer_name,
        'Truck Plate': order.truck_plate,
        'Product': order.product_name,
        'Order Volume (L)': parseFloat(order.order_volume.toString()).toFixed(2),
        'Transaction Volume (L)': parseFloat(order.transaction_volume.toString()).toFixed(2),
        'Volume Remaining (L)': parseFloat(order.volume_remain.toString()).toFixed(2),
        'Status': order.order_status,
        'Order Date': new Date(order.order_date).toLocaleDateString('en-GB')
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Incomplete Orders');
      
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Incomplete_Orders_${new Date().toISOString().split('T')[0]}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    const fetchStats = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/admin/stats`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        
        console.log('=== ADMIN DASHBOARD DATA DEBUG ===');
        console.log('Full response:', response);
        console.log('Response data:', response.data);
        console.log('Response data type:', typeof response.data);
        console.log('totalCustomers value:', response.data?.totalCustomers);
        console.log('totalCustomers type:', typeof response.data?.totalCustomers);
        
        if (response.data && typeof response.data === 'object') {
          const data = response.data;
          
          // Direct access - backend returns stats object directly
          const totalCustomers = data.totalCustomers ?? 0;
          const pendingOrders = data.pendingOrders ?? 0;
          const processingOrders = data.processingOrders ?? 0;
          const completedOrders = data.completedOrders ?? 0;
          const cancelledOrders = data.cancelledOrders ?? 0;
          
          console.log('=== PARSED VALUES ===');
          console.log('totalCustomers:', totalCustomers, typeof totalCustomers);
          console.log('pendingOrders:', pendingOrders);
          console.log('processingOrders:', processingOrders);
          console.log('completedOrders:', completedOrders);
          console.log('cancelledOrders:', cancelledOrders);
          
          const newStats = {
            totalCustomers: Number(totalCustomers) || 0,
            pendingOrders: Number(pendingOrders) || 0,
            processingOrders: Number(processingOrders) || 0,
            completedOrders: Number(completedOrders) || 0,
            cancelledOrders: Number(cancelledOrders) || 0,
            recentOrders: Array.isArray(data.recentOrders) ? data.recentOrders : [],
            orderTrends: Array.isArray(data.orderTrends) ? data.orderTrends : [],
            customerActivity: data.customerActivity || {
              active_customers: 0,
              new_customers: 0,
              inactive_customers: 0
            }
          };
          
          console.log('=== SETTING STATS ===');
          console.log('New stats object:', newStats);
          
          setStats(newStats);
        } else {
          console.error('Invalid response data:', response.data);
        }
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setLoading(false);
      }
    };

    const fetchIncompleteOrders = async () => {
      try {
        setLoadingIncomplete(true);
        const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders/incomplete`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        if (Array.isArray(response.data)) {
          setIncompleteOrders(response.data);
        }
      } catch (error) {
        console.error('Error fetching incomplete orders:', error);
      } finally {
        setLoadingIncomplete(false);
      }
    };

    if (token) {
      fetchStats();
      fetchIncompleteOrders();
    }
  }, [token]);

  // Prepare order trends data from real API data
  const getOrderTrendsData = () => {
    if (!stats.orderTrends || stats.orderTrends.length === 0) {
      // Fallback to current stats if no trend data
      return {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Current Week'],
        datasets: [
          {
            label: 'Pending',
            data: [0, 0, 0, 0, stats.pendingOrders],
            borderColor: '#FDE047',
            backgroundColor: 'rgba(253, 224, 71, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Processing',
            data: [0, 0, 0, 0, stats.processingOrders],
            borderColor: '#3B82F6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Completed',
            data: [0, 0, 0, 0, stats.completedOrders],
            borderColor: '#10B981',
            backgroundColor: 'rgba(16, 185, 129, 0.1)',
            tension: 0.4,
            fill: true
          },
          {
            label: 'Cancelled',
            data: [0, 0, 0, 0, stats.cancelledOrders],
            borderColor: '#EF4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            tension: 0.4,
            fill: true
          }
        ]
      };
    }

    const labels = stats.orderTrends.map((_, index) => {
      if (index === stats.orderTrends!.length - 1) return 'Current Week';
      return `Week ${index + 1}`;
    });

    return {
      labels,
      datasets: [
        {
          label: 'Pending',
          data: stats.orderTrends.map(w => parseInt(w.pending) || 0),
          borderColor: '#FDE047',
          backgroundColor: 'rgba(253, 224, 71, 0.1)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        {
          label: 'Processing',
          data: stats.orderTrends.map(w => parseInt(w.processing) || 0),
          borderColor: '#3B82F6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        {
          label: 'Completed',
          data: stats.orderTrends.map(w => parseInt(w.completed) || 0),
          borderColor: '#10B981',
          backgroundColor: 'rgba(16, 185, 129, 0.1)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        },
        {
          label: 'Cancelled',
          data: stats.orderTrends.map(w => parseInt(w.cancelled) || 0),
          borderColor: '#EF4444',
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          tension: 0.4,
          fill: true,
          pointRadius: 4,
          pointHoverRadius: 6
        }
      ]
    };
  };

  // Doughnut chart data for order status distribution
  const orderStatusData = {
    labels: ['Pending', 'Processing', 'Completed', 'Cancelled'],
    datasets: [
      {
        data: [
          stats.pendingOrders,
          stats.processingOrders,
          stats.completedOrders,
          stats.cancelledOrders
        ],
        backgroundColor: [
          '#FDE047', // Yellow for pending
          '#3B82F6', // Blue for processing
          '#10B981', // Green for completed
          '#EF4444'  // Red for cancelled
        ],
        borderWidth: 3,
        borderColor: '#ffffff',
        hoverOffset: 4
      }
    ]
  };

  // Bar chart data for customer activity
  const customerActivityData = {
    labels: ['Active Customers', 'New Customers', 'Inactive Customers'],
    datasets: [
      {
        label: 'Customer Count',
        data: [
          stats.customerActivity?.active_customers || 0,
          stats.customerActivity?.new_customers || 0,
          stats.customerActivity?.inactive_customers || 0
        ],
        backgroundColor: [
          '#3B82F6',
          '#10B981',
          '#6B7280'
        ],
        borderRadius: 8,
        borderWidth: 0,
        barThickness: 50
      }
    ]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          usePointStyle: true,
          padding: 15,
          font: {
            size: 12
          }
        }
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        padding: 12,
        titleFont: {
          size: 14
        },
        bodyFont: {
          size: 13
        },
        cornerRadius: 8,
        displayColors: true
      }
    },
    scales: {
      x: {
        grid: {
          display: false
        },
        ticks: {
          font: {
            size: 11
          }
        }
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.05)'
        },
        ticks: {
          stepSize: 1,
          font: {
            size: 11
          }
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
        labels: {
          usePointStyle: true,
          padding: 15,
          font: {
            size: 12
          }
        }
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        padding: 12,
        cornerRadius: 8
      }
    },
    cutout: '60%'
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        padding: 12,
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        grid: {
          display: false
        },
        ticks: {
          font: {
            size: 11
          }
        }
      },
      y: {
        beginAtZero: true,
        grid: {
          color: 'rgba(0, 0, 0, 0.05)'
        },
        ticks: {
          stepSize: 1,
          font: {
            size: 11
          }
        }
      }
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <div className="h-8 bg-gray-200 rounded w-64 mb-2 animate-pulse"></div>
            <div className="h-4 bg-gray-200 rounded w-96 animate-pulse"></div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="bg-white rounded-xl shadow-soft p-6 animate-pulse">
              <div className="h-16 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-xl shadow-soft p-6 animate-pulse">
              <div className="h-64 bg-gray-200 rounded"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const totalOrders = stats.pendingOrders + stats.processingOrders + stats.completedOrders + stats.cancelledOrders;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Admin Dashboard</h1>
          <p className="text-sm text-gray-600">Overview of orders, customers, and system status</p>
        </div>
        <div className="text-sm text-gray-500 bg-gray-50 px-4 py-2 rounded-lg">
          Last updated: {new Date().toLocaleString()}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl shadow-soft p-6 border border-blue-200 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-blue-700 mb-1">Total Customers</p>
              <p className="text-3xl font-bold text-blue-900">{stats.totalCustomers || 0}</p>
            </div>
            <div className="bg-blue-500 rounded-xl p-3">
              <Users className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 rounded-xl shadow-soft p-6 border border-yellow-200 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-yellow-700 mb-1">Pending Orders</p>
              <p className="text-3xl font-bold text-yellow-900">{stats.pendingOrders || 0}</p>
            </div>
            <div className="bg-yellow-500 rounded-xl p-3">
              <Clock className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-xl shadow-soft p-6 border border-indigo-200 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-indigo-700 mb-1">Processing</p>
              <p className="text-3xl font-bold text-indigo-900">{stats.processingOrders || 0}</p>
            </div>
            <div className="bg-indigo-500 rounded-xl p-3">
              <Loader2 className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl shadow-soft p-6 border border-green-200 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-green-700 mb-1">Completed</p>
              <p className="text-3xl font-bold text-green-900">{stats.completedOrders || 0}</p>
            </div>
            <div className="bg-green-500 rounded-xl p-3">
              <CheckCircle className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl shadow-soft p-6 border border-red-200 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-red-700 mb-1">Cancelled</p>
              <p className="text-3xl font-bold text-red-900">{stats.cancelledOrders || 0}</p>
            </div>
            <div className="bg-red-500 rounded-xl p-3">
              <XCircle className="h-6 w-6 text-white" />
            </div>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Trends Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-soft p-6 border border-gray-100 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-gray-900">Order Trends (5 Weeks)</h2>
            <TrendingUp className="h-5 w-5 text-gray-400" />
          </div>
          <div style={{ height: '320px' }}>
            <Line data={getOrderTrendsData()} options={chartOptions} />
          </div>
        </div>

        {/* Order Status Distribution */}
        <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-gray-900">Order Status Distribution</h2>
            <BarChart3 className="h-5 w-5 text-gray-400" />
          </div>
          {totalOrders > 0 ? (
            <div style={{ height: '320px' }}>
              <Doughnut data={orderStatusData} options={doughnutOptions} />
            </div>
          ) : (
            <div style={{ height: '320px' }} className="flex items-center justify-center">
              <EmptyState
                icon={BarChart3}
                title="No Orders Yet"
                description="Start creating orders to see distribution data"
              />
            </div>
          )}
        </div>
      </div>

      {/* Customer Activity Chart */}
      <div className="bg-white rounded-xl shadow-soft p-6 border border-gray-100 hover:shadow-medium transition-all duration-200">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-gray-900">Customer Activity</h2>
          <Users className="h-5 w-5 text-gray-400" />
        </div>
        <div style={{ height: '280px' }}>
          <Bar data={customerActivityData} options={barOptions} />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-4">
          <div className="text-center p-3 bg-blue-50 rounded-lg">
            <p className="text-2xl font-bold text-blue-900">{stats.customerActivity?.active_customers || 0}</p>
            <p className="text-xs text-blue-700 mt-1">Active (30 days)</p>
          </div>
          <div className="text-center p-3 bg-green-50 rounded-lg">
            <p className="text-2xl font-bold text-green-900">{stats.customerActivity?.new_customers || 0}</p>
            <p className="text-xs text-green-700 mt-1">New (30 days)</p>
          </div>
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <p className="text-2xl font-bold text-gray-900">{stats.customerActivity?.inactive_customers || 0}</p>
            <p className="text-xs text-gray-700 mt-1">Inactive (90+ days)</p>
          </div>
        </div>
      </div>

      {/* Incomplete Orders Alert Section */}
      {incompleteOrders.length > 0 && (
        <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border-l-4 border-yellow-400 rounded-xl shadow-soft">
          <div className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="bg-yellow-500 rounded-lg p-2">
                  <AlertTriangle className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Incomplete Orders ({incompleteOrders.length})
                  </h2>
                  <p className="text-sm text-gray-600">Orders with remaining volume</p>
                </div>
              </div>
              <button
                onClick={exportIncompleteOrders}
                disabled={exporting || incompleteOrders.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
              >
                <Download className="h-4 w-4" />
                {exporting ? 'Exporting...' : 'Export Excel'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-yellow-100">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Order ID</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Batch</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Customer</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Truck</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Order Volume</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Filled</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Remaining</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {incompleteOrders.slice(0, 10).map((order) => {
                    const orderVol = parseFloat(String(order.order_volume || 0));
                    const transVol = parseFloat(String(order.transaction_volume || 0));
                    const completionPercent = orderVol > 0 ? ((transVol / orderVol) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={order.order_id} className="hover:bg-yellow-50 transition-colors">
                        <td className="px-4 py-3 text-sm font-semibold text-gray-900">#{order.order_id}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{order.batch_number}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{order.customer_name}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{order.truck_plate || 'N/A'}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{parseFloat(String(order.order_volume || 0)).toLocaleString()}L</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{parseFloat(String(order.transaction_volume || 0)).toLocaleString()}L <span className="text-xs text-gray-500">({completionPercent}%)</span></td>
                        <td className="px-4 py-3 text-sm">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-yellow-200 text-yellow-800 border border-yellow-400">
                            <AlertTriangle className="w-3 h-3 mr-1" />
                            {parseFloat(String(order.volume_remain || 0)).toLocaleString()}L
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span className="inline-flex px-2.5 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                            {order.order_status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {incompleteOrders.length > 10 && (
                <p className="mt-4 text-sm text-gray-600 text-center">
                  ...and {incompleteOrders.length - 10} more incomplete orders
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recent Orders */}
      <div className="bg-white rounded-xl shadow-soft border border-gray-100">
        <div className="p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-6">Recent Orders (Last 5)</h2>
          <div className="space-y-4">
            {stats.recentOrders.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No Recent Orders"
                description="Orders will appear here once they are created"
              />
            ) : (
              stats.recentOrders.slice(0, 5).map((order) => (
                <div key={order.order_id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex items-center space-x-4">
                    <div className="flex-shrink-0">
                      {order.status === 'completed' || order.status === 'processed' ? (
                        <div className="bg-green-100 rounded-lg p-2">
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        </div>
                      ) : order.status === 'pending' ? (
                        <div className="bg-yellow-100 rounded-lg p-2">
                          <Clock className="h-5 w-5 text-yellow-600" />
                        </div>
                      ) : order.status === 'processing' || order.status === 'active' ? (
                        <div className="bg-blue-100 rounded-lg p-2">
                          <Loader2 className="h-5 w-5 text-blue-600" />
                        </div>
                      ) : (
                        <div className="bg-red-100 rounded-lg p-2">
                          <XCircle className="h-5 w-5 text-red-600" />
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        Order #{order.order_id} - {order.batch_number}
                      </p>
                      <p className="text-sm text-gray-600">
                        {order.customer_name} • {new Date(order.order_date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div>
                    <span className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full ${
                      order.status === 'completed' || order.status === 'processed' ? 'bg-green-100 text-green-800' :
                      order.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                      order.status === 'active' || order.status === 'processing' ? 'bg-blue-100 text-blue-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {order.status === 'active' ? 'Active' : 
                       order.status === 'processing' ? 'Processing' :
                       order.status === 'processed' ? 'Completed' :
                       order.status === 'completed' ? 'Completed' :
                       order.status}
                    </span>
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

export default AdminDashboard;
