import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Plus, Eye, Edit, Trash2, Filter, Download, Info, DollarSign, CreditCard, Wallet, Building, Smartphone } from 'lucide-react';
import * as XLSX from 'xlsx';
import { StatusBadge } from '../../../components/StatusBadge';
import { Tooltip } from '../../../components/Tooltip';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store/store';

interface Payment {
  payment_id: number;
  order_id: number;
  customer_id: number;
  amount: number;
  payment_type: string;
  payment_date: string;
  reference: string;
  notes: string;
  created_at: string;
  batch_number: string;
  order_date: string;
  customer_name: string;
  customer_tin: string;
  product_name: string;
}

const PaymentList: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    customerName: '',
    paymentType: '',
    fromDate: '',
    toDate: ''
  });
  const [exporting, setExporting] = useState(false);

  const { token } = useSelector((state: RootState) => state.auth);
  const navigate = useNavigate();

  // Filter payments based on filters
  const filteredPayments = payments.filter(payment => {
    const matchesCustomer = !filters.customerName ||
      payment.customer_name.toLowerCase().includes(filters.customerName.toLowerCase());

    const matchesType = !filters.paymentType ||
      payment.payment_type === filters.paymentType;

    const matchesFromDate = !filters.fromDate ||
      new Date(payment.payment_date) >= new Date(filters.fromDate);

    const matchesToDate = !filters.toDate ||
      new Date(payment.payment_date) <= new Date(filters.toDate);

    return matchesCustomer && matchesType && matchesFromDate && matchesToDate;
  });

  // Calculate summary statistics
  const summary = {
    totalPayments: filteredPayments.length,
    totalAmount: filteredPayments.reduce((sum, p) => sum + p.amount, 0),
    cashAmount: filteredPayments.filter(p => p.payment_type?.toLowerCase() === 'cash').reduce((sum, p) => sum + p.amount, 0),
    bankAmount: filteredPayments.filter(p => p.payment_type?.toLowerCase().includes('bank')).reduce((sum, p) => sum + p.amount, 0),
    mobileAmount: filteredPayments.filter(p => p.payment_type?.toLowerCase().includes('mobile') || p.payment_type?.toLowerCase().includes('momo')).reduce((sum, p) => sum + p.amount, 0)
  };

  // Export payments to Excel
  const exportPaymentsToExcel = () => {
    try {
      setExporting(true);
      const exportData = filteredPayments.map(payment => ({
        'Payment ID': payment.payment_id,
        'Order ID': payment.order_id,
        'Customer Name': payment.customer_name,
        'Customer TIN': payment.customer_tin,
        'Batch Number': payment.batch_number,
        'Product': payment.product_name,
        'Amount (TZS)': payment.amount.toFixed(2),
        'Payment Type': payment.payment_type,
        'Reference': payment.reference,
        'Notes': payment.notes || '',
        'Payment Date': new Date(payment.payment_date).toLocaleDateString('en-GB'),
        'Created At': new Date(payment.created_at).toLocaleDateString('en-GB')
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Payments');
      
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Payments_${new Date().toISOString().split('T')[0]}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      setError('Failed to export payments to Excel');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/payments`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setPayments(response.data);
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch payments');
      setLoading(false);
    }
  };

  const handleDelete = async (paymentId: number) => {
    if (!window.confirm('Are you sure you want to delete this payment? This action cannot be undone.')) return;

    try {
      setError(''); // Clear any existing errors
      await axios.delete(`${import.meta.env.VITE_ROUTE_API_URL}/payments/${paymentId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      // Show success feedback
      alert('Payment deleted successfully');
      fetchPayments();
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || 'Failed to delete payment';
      setError(errorMessage);
      console.error('Delete error:', err);
    }
  };

  const paymentTypes = [...new Set(payments.map(p => p.payment_type))];

  if (loading) return <div className="flex justify-center items-center h-64">Loading...</div>;
  if (error) return <div className="text-gray-800 text-center">{error}</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mt-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Payment Management</h1>
          <p className="text-sm text-gray-500 mt-1">View and manage all customer payments</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportPaymentsToExcel}
            disabled={exporting || filteredPayments.length === 0}
            className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="h-4 w-4 mr-2" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </button>
          <button
            onClick={() => navigate('/dashboard/payments/create')}
            className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors flex items-center"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add Payment
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-lg shadow p-4 border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Total Payments</p>
              <p className="text-2xl font-bold text-gray-900">{summary.totalPayments}</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-full">
              <CreditCard className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Total Amount</p>
              <p className="text-2xl font-bold text-green-600">
                TZS {summary.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="p-3 bg-green-100 rounded-full">
              <DollarSign className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-yellow-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Cash</p>
              <p className="text-xl font-bold text-yellow-600">
                TZS {summary.cashAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="p-2 bg-yellow-100 rounded-full">
              <Wallet className="h-5 w-5 text-yellow-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Bank</p>
              <p className="text-xl font-bold text-blue-600">
                TZS {summary.bankAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="p-2 bg-blue-100 rounded-full">
              <Building className="h-5 w-5 text-blue-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-purple-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Mobile</p>
              <p className="text-xl font-bold text-purple-600">
                TZS {summary.mobileAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="p-2 bg-purple-100 rounded-full">
              <Smartphone className="h-5 w-5 text-purple-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white shadow-md rounded-lg p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">Filters</h3>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="text-gray-600 hover:text-black flex items-center"
          >
            <Filter className="h-4 w-4 mr-1" />
            {showFilters ? 'Hide Filters' : 'Show Filters'}
          </button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Customer Name
              </label>
              <input
                type="text"
                value={filters.customerName}
                onChange={(e) => setFilters({...filters, customerName: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
                placeholder="Search by customer..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Payment Type
              </label>
              <select
                value={filters.paymentType}
                onChange={(e) => setFilters({...filters, paymentType: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
              >
                <option value="">All Types</option>
                {paymentTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={filters.fromDate}
                onChange={(e) => setFilters({...filters, fromDate: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={filters.toDate}
                onChange={(e) => setFilters({...filters, toDate: e.target.value})}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Payment Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-500">Total Payments</h3>
          <p className="text-2xl font-bold text-gray-900">{payments.length}</p>
        </div>
        <div className="bg-white p-4 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-500">Total Amount</h3>
          <p className="text-2xl font-bold text-gray-900">
            Tsh {payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-500">Average Payment</h3>
          <p className="text-2xl font-bold text-gray-900">
            Tsh {payments.length > 0 ?
              (payments.reduce((sum, p) => sum + parseFloat(p.amount.toString()), 0) / payments.length).toLocaleString(undefined, {maximumFractionDigits: 2})
              : '0'}
          </p>
        </div>
        <div className="bg-white p-4 rounded-lg shadow">
          <h3 className="text-sm font-medium text-gray-500">Active Customers</h3>
          <p className="text-2xl font-bold text-gray-900">
            {new Set(payments.map(p => p.customer_id)).size}
          </p>
        </div>
      </div>

      {/* Payments Table */}
      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Payment ID
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Customer
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Order
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Amount
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                <div className="flex items-center gap-1">
                  Type
                  <Tooltip content="Payment method: Cash, Bank Transfer, or Mobile Money" />
                </div>
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredPayments.map((payment) => (
              <tr key={payment.payment_id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  #{payment.payment_id}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">
                    {payment.customer_name}
                  </div>
                  <div className="text-sm text-gray-500">
                    TIN: {payment.customer_tin}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">
                    {payment.batch_number}
                  </div>
                  <div className="text-sm text-gray-500">
                    {payment.product_name}
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  Tsh {parseFloat(payment.amount.toString()).toLocaleString()}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <StatusBadge 
                    status={payment.payment_type?.toLowerCase() || 'unknown'} 
                    size="sm"
                  />
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {new Date(payment.payment_date).toLocaleDateString('en-GB')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <div className="flex space-x-3">
                    <button
                      onClick={() => navigate(`/dashboard/payments/${payment.payment_id}`)}
                      className="text-gray-600 hover:text-black"
                    >
                      <Eye className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => navigate(`/dashboard/payments/${payment.payment_id}/edit`)}
                      className="text-gray-600 hover:text-black"
                    >
                      <Edit className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDelete(payment.payment_id)}
                      className="text-gray-600 hover:text-black"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filteredPayments.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                  No payments found matching the criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PaymentList;