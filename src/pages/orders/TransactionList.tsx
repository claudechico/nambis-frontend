/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { Eye, AlertTriangle, X, CheckCircle, Download, Filter, Pencil, Info, Calendar, DollarSign, TrendingUp } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { Tooltip } from '../../components/Tooltip';
import { RootState } from '../../store/store'; // Adjust the path if needed
import * as XLSX from 'xlsx';

const TransactionList = () => {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [transactionsPerPage] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchCriteria, setSearchCriteria] = useState('order_id');
  const [incompleteOrders, setIncompleteOrders] = useState([]);
  const [showIncompleteAlert, setShowIncompleteAlert] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState<string>(''); // Format: YYYY-MM or '' for all
  const [dateRangeStart, setDateRangeStart] = useState('');
  const [dateRangeEnd, setDateRangeEnd] = useState('');
  const [exporting, setExporting] = useState(false);
  const [editingOrder, setEditingOrder] = useState<any>(null);
  const [editVolume, setEditVolume] = useState('');
  const [editLoading, setEditLoading] = useState(false);
  const { role, data } = useSelector((state: RootState) => state.auth);
  const token = data?.token;

  const fetchTransactions = useCallback(async () => {
    try {
      let endpoint = `${import.meta.env.VITE_ROUTE_API_URL}/orders/transactions`; // Default endpoint for admin
      if (role === 'customer') {
        const customerId = data?.data?.customer_id || data?.data?.id;
        if (customerId) {
          endpoint = `${import.meta.env.VITE_ROUTE_API_URL}/orders/transactions/customer/${customerId}`; // Endpoint for customer
          console.log('Customer ID:', customerId);
        } else {
          console.error('Customer ID not found');
          return;
        }
      }

      const response = await axios.get(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (Array.isArray(response.data)) {
        setTransactions(response.data);
      } else {
        setError('Unexpected response format');
      }
      setLoading(false);
    } catch (err) {
      console.error('Error fetching transactions:', err.response ? err.response.data : err.message);
      setError('Failed to fetch transactions');
      setLoading(false);
    }
  }, [role, data, token]);

  // Formatting helpers
  const formatAmount = (val: any) => {
    const n = typeof val === 'number' ? val : parseFloat(val);
    if (isNaN(n)) return val ?? '';
    return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
  };

  const formatPrice = (val: any) => {
    const n = typeof val === 'number' ? val : parseFloat(val);
    if (isNaN(n)) return val ?? '';
    return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
  };

  const formatVolume = (val: any) => {
    const n = typeof val === 'number' ? val : parseFloat(val);
    if (isNaN(n)) return val ?? '';
    return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  const fetchIncompleteOrders = useCallback(async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders/incomplete`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (Array.isArray(response.data)) {
        setIncompleteOrders(response.data);
      }
    } catch (err) {
      console.error('Error fetching incomplete orders:', err);
    }
  }, [token]);

  useEffect(() => {
    fetchTransactions();
    fetchIncompleteOrders();
  }, [fetchTransactions, fetchIncompleteOrders]);

  const handleViewTransaction = (transaction) => {
    setSelectedTransaction(transaction);
  };

  const closeModal = () => {
    setSelectedTransaction(null);
  };

  const handleEditVolume = async () => {
    if (!editingOrder || editVolume === '') {
      alert('Please enter a valid volume remaining');
      return;
    }

    const volumeRemain = parseFloat(editVolume);
    if (isNaN(volumeRemain) || volumeRemain < 0) {
      alert('Please enter a valid volume remaining (must be 0 or greater)');
      return;
    }

    setEditLoading(true);
    try {
      // Get transaction_id from the editingOrder
      const transactionId = editingOrder.transaction_id;
      if (!transactionId) {
        alert('Transaction ID not found');
        setEditLoading(false);
        return;
      }

      await axios.put(
        `${import.meta.env.VITE_ROUTE_API_URL}/orders/transactions/${transactionId}/volume_remain`,
        { volume_remain: volumeRemain },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );
      
      alert('Volume remaining updated successfully');
      setEditingOrder(null);
      setEditVolume('');
      fetchTransactions(); // Refresh transactions
    } catch (err: any) {
      console.error('Error updating volume remaining:', err);
      alert(err.response?.data?.message || 'Failed to update volume remaining');
    } finally {
      setEditLoading(false);
    }
  };

  const indexOfLastTransaction = currentPage * transactionsPerPage;
  const indexOfFirstTransaction = indexOfLastTransaction - transactionsPerPage;
  
  const filteredTransactions = transactions.filter(transaction => {
    const term = searchTerm.toLowerCase();
    
    // Apply search filter
    let matchesSearch = true;
    if (searchCriteria === 'order_id') {
      matchesSearch = transaction.order_id.toString().includes(term);
    } else if (searchCriteria === 'batch_number') {
      matchesSearch = transaction.batch_number.toLowerCase().includes(term);
    } else if (searchCriteria === 'customer_name' && role !== 'customer') {
      matchesSearch = (transaction.customer_name || '').toLowerCase().includes(term);
    }
    
    // Apply month filter
    let matchesMonth = true;
    if (selectedMonth) {
      const transactionDate = transaction.receptdatetime || transaction.transaction_date || transaction.ReceptDateTime;
      if (transactionDate) {
        const date = new Date(transactionDate);
        const monthStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        matchesMonth = monthStr === selectedMonth;
      } else {
        matchesMonth = false;
      }
    }

    // Apply date range filter (January to April)
    let matchesDateRange = true;
    if (dateRangeStart && dateRangeEnd) {
      const transactionDate = transaction.receptdatetime || transaction.transaction_date || transaction.ReceptDateTime;
      if (transactionDate) {
        const date = new Date(transactionDate);
        const startDate = new Date(dateRangeStart);
        const endDate = new Date(dateRangeEnd);
        endDate.setHours(23, 59, 59, 999);
        
        if (isNaN(date.getTime()) || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
          matchesDateRange = false;
        } else {
          matchesDateRange = date >= startDate && date <= endDate;
        }
      } else {
        matchesDateRange = false;
      }
    }
    
    return matchesSearch && matchesMonth && matchesDateRange;
  });

  const currentTransactions = filteredTransactions.slice(indexOfFirstTransaction, indexOfLastTransaction);
  const totalPages = Math.ceil(filteredTransactions.length / transactionsPerPage);

  const handlePageChange = (pageNumber) => {
    setCurrentPage(pageNumber);
  };

  // Generate list of available months from transactions
  const getAvailableMonths = () => {
    const months = new Set<string>();
    transactions.forEach((transaction: any) => {
      const transactionDate = transaction.receptdatetime || transaction.transaction_date || transaction.ReceptDateTime;
      if (transactionDate) {
        const date = new Date(transactionDate);
        const monthStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const displayStr = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
        months.add(`${monthStr}|${displayStr}`);
      }
    });
    return Array.from(months).sort().reverse().map(m => {
      const [value, label] = m.split('|');
      return { value, label };
    });
  };

  // Export transactions to Excel
  const exportToExcel = async () => {
    try {
      setExporting(true);
      
      // Fetch payment data for all orders to determine paid/unpaid status
      const orderIds = [...new Set(filteredTransactions.map((t: any) => t.order_id))];
      const paymentStatusMap = new Map<number, { paid: number; transactionAmount: number; status: string }>();
      
      // Fetch payment status for each order
      for (const orderId of orderIds) {
        try {
          const paymentResponse = await axios.get(
            `${import.meta.env.VITE_ROUTE_API_URL}/orders/${orderId}/payment-status`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const paymentData = paymentResponse.data;
          paymentStatusMap.set(orderId, {
            paid: parseFloat(paymentData.paid_amount || 0),
            transactionAmount: parseFloat(paymentData.transaction_amount || 0),
            status: paymentData.payment_status || 'unpaid'
          });
        } catch (err) {
          // If payment status fetch fails, mark as unknown
          paymentStatusMap.set(orderId, {
            paid: 0,
            transactionAmount: 0,
            status: 'unknown'
          });
        }
      }

      // Prepare data for export
      const exportData = filteredTransactions.map((transaction: any) => {
        const transactionDate = transaction.receptdatetime || transaction.transaction_date || transaction.ReceptDateTime;
        const date = transactionDate ? new Date(transactionDate) : null;
        const month = date ? date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' }) : 'N/A';
        
        const paymentInfo = paymentStatusMap.get(transaction.order_id) || { paid: 0, transactionAmount: 0, status: 'unknown' };
        const paymentStatus = paymentInfo.status === 'paid' ? 'Paid' : 
                             paymentInfo.status === 'partial' ? 'Partial' : 
                             paymentInfo.status === 'unpaid' ? 'Unpaid' : 'Unknown';
        
        return {
          'Order ID': transaction.order_id,
          'Batch Number': transaction.batch_number || '',
          ...(role !== 'customer' ? { 'Customer Name': transaction.customer_name || '' } : {}),
          'Amount (TZS)': parseFloat(transaction.amount || 0),
          'Volume (L)': parseFloat(transaction.volume || 0),
          'Price (TZS)': parseFloat(transaction.price || 0),
          'Volume Remaining (L)': parseFloat(transaction.volume_remain || 0),
          'Order Status': transaction.order_status || '',
          'Payment Status': paymentStatus,
          'Paid Amount (TZS)': paymentInfo.paid,
          'Transaction Amount (TZS)': paymentInfo.transactionAmount,
          'Receipt Code': transaction.receiptcode || transaction.Receiptcode || '',
          'Date': date ? date.toLocaleDateString('en-GB') : 'N/A',
          'Time': date ? date.toLocaleTimeString('en-GB') : 'N/A',
          'Month': month,
          'Pump ID': transaction.pump_id || '',
          'Truck Plate': transaction.platno || transaction.PlateNo || ''
        };
      });

      // Create workbook and worksheet
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Transactions');

      // Set column widths
      const colWidths = [
        { wch: 10 }, // Order ID
        { wch: 15 }, // Batch Number
        ...(role !== 'customer' ? [{ wch: 20 }] : []), // Customer Name
        { wch: 15 }, // Amount
        { wch: 12 }, // Volume
        { wch: 12 }, // Price
        { wch: 18 }, // Volume Remaining
        { wch: 12 }, // Order Status
        { wch: 15 }, // Payment Status
        { wch: 15 }, // Paid Amount
        { wch: 20 }, // Transaction Amount
        { wch: 15 }, // Receipt Code
        { wch: 12 }, // Date
        { wch: 12 }, // Time
        { wch: 15 }, // Month
        { wch: 10 }, // Pump ID
        { wch: 12 }  // Truck Plate
      ];
      ws['!cols'] = colWidths;

      // Generate filename
      const monthStr = selectedMonth 
        ? new Date(selectedMonth + '-01').toLocaleDateString('en-US', { year: 'numeric', month: 'long' })
        : 'All';
      const filename = `Transactions_${monthStr}_${new Date().toISOString().split('T')[0]}.xlsx`;

      // Save file
      XLSX.writeFile(wb, filename);
      
      setExporting(false);
    } catch (err) {
      console.error('Error exporting to Excel:', err);
      setExporting(false);
      alert('Failed to export transactions. Please try again.');
    }
  };

  if (loading) return <div className="flex justify-center items-center h-64">Loading...</div>;
  if (error) return <div className="text-red-500 text-center">{error}</div>;

  // Incomplete orders that are not completed/processed (for alert banner)
  const activeIncompleteOrders = incompleteOrders.filter((o: any) => {
    const s = (o.order_status || '').toLowerCase();
    return s !== 'completed' && s !== 'processed';
  });

  // Helper: order is completed so should not show/count as incomplete
  const isOrderCompleted = (t: any) => {
    const s = (t.order_status || '').toLowerCase();
    return s === 'completed' || s === 'processed';
  };

  // Count incomplete transactions in current view (exclude completed/processed orders)
  const incompleteCount = currentTransactions.filter(t => {
    if (isOrderCompleted(t)) return false;
    const volumeRemain = parseFloat(t.volume_remain) || 0;
    return volumeRemain > 0;
  }).length;

  // Calculate summary statistics
  const summary = {
    totalTransactions: filteredTransactions.length,
    totalAmount: filteredTransactions.reduce((sum: number, t: any) => sum + (parseFloat(t.amount) || 0), 0),
    totalVolume: filteredTransactions.reduce((sum: number, t: any) => sum + (parseFloat(t.volume) || 0), 0),
    incompleteCount: filteredTransactions.filter((t: any) => !isOrderCompleted(t) && parseFloat(t.volume_remain || 0) > 0).length
  };

  return (
    <div>
      <div className="flex justify-between items-center mt-4 mb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Transactions</h1>
          <p className="text-sm text-gray-500 mt-1">View all fuel transactions from PTS (Point of Sale system)</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow p-4 border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Total Transactions</p>
              <p className="text-2xl font-bold text-gray-900">{summary.totalTransactions}</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-full">
              <TrendingUp className="h-6 w-6 text-blue-600" />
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
        <div className="bg-white rounded-lg shadow p-4 border border-purple-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Total Volume</p>
              <p className="text-2xl font-bold text-purple-600">
                {summary.totalVolume.toFixed(2)} L
              </p>
            </div>
            <div className="p-3 bg-purple-100 rounded-full">
              <TrendingUp className="h-6 w-6 text-purple-600" />
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-yellow-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 mb-1">Incomplete</p>
              <p className="text-2xl font-bold text-yellow-600">{summary.incompleteCount}</p>
            </div>
            <div className="p-3 bg-yellow-100 rounded-full">
              <AlertTriangle className="h-6 w-6 text-yellow-600" />
            </div>
          </div>
        </div>
      </div>
      
      {/* Incomplete Orders Alert - only orders that are not completed/processed */}
      {showIncompleteAlert && activeIncompleteOrders.length > 0 && (
        <div className="mt-4 mb-4 bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-md shadow-sm">
          <div className="flex items-start">
            <AlertTriangle className="h-5 w-5 text-yellow-400 mt-0.5 mr-3 flex-shrink-0" />
            <div className="flex-1">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-sm font-medium text-yellow-800">
                    {activeIncompleteOrders.length} Order{activeIncompleteOrders.length !== 1 ? 's' : ''} with Incomplete Volume
                  </h3>
                  <p className="mt-1 text-sm text-yellow-700">
                    Some orders have remaining volume that needs to be filled. Click to view details.
                  </p>
                  <div className="mt-2 space-y-1">
                    {activeIncompleteOrders.slice(0, 3).map((order: any) => (
                      <div key={order.order_id} className="text-xs text-yellow-600">
                        • Order #{order.order_id} ({order.batch_number}): {formatVolume(order.volume_remain)}L remaining
                      </div>
                    ))}
                    {activeIncompleteOrders.length > 3 && (
                      <div className="text-xs text-yellow-600">
                        ...and {activeIncompleteOrders.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setShowIncompleteAlert(false)}
                  className="ml-4 text-yellow-400 hover:text-yellow-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Incomplete Transactions in Current View Alert */}
      {incompleteCount > 0 && (
        <div className="mb-4 bg-orange-50 border border-orange-200 p-3 rounded-md">
          <div className="flex items-center">
            <AlertTriangle className="h-4 w-4 text-orange-500 mr-2" />
            <span className="text-sm text-orange-800">
              {incompleteCount} transaction{incompleteCount !== 1 ? 's' : ''} in this view have incomplete volume
            </span>
          </div>
        </div>
      )}
      
      <div className="mb-4 flex items-center flex-wrap gap-2">
        <select 
          value={searchCriteria} 
          onChange={(e) => setSearchCriteria(e.target.value)} 
          className="border border-gray-300 rounded p-2"
        >
          <option value="order_id">Order ID</option>
          <option value="batch_number">Batch Number</option>
          {role !== 'customer' && (
            <option value="customer_name">Customer Name</option>
          )}
        </select>
        <input
          type="text"
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="border border-gray-300 rounded p-2 w-1/3"
        />
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-gray-500" />
          <select
            value={selectedMonth}
            onChange={(e) => {
              setSelectedMonth(e.target.value);
              setCurrentPage(1); // Reset to first page when filter changes
            }}
            className="border border-gray-300 rounded p-2"
          >
            <option value="">All Months</option>
            {getAvailableMonths().map((month) => (
              <option key={month.value} value={month.value}>
                {month.label}
              </option>
            ))}
          </select>
          <label className="text-sm text-gray-600">From:</label>
          <input
            type="date"
            value={dateRangeStart}
            onChange={(e) => {
              setDateRangeStart(e.target.value);
              if (!dateRangeEnd) {
                const currentYear = new Date().getFullYear();
                setDateRangeEnd(`${currentYear}-04-30`);
              }
              setCurrentPage(1);
            }}
            className="border border-gray-300 rounded p-2"
            placeholder="Start date"
          />
          <label className="text-sm text-gray-600">To:</label>
          <input
            type="date"
            value={dateRangeEnd}
            onChange={(e) => {
              setDateRangeEnd(e.target.value);
              setCurrentPage(1);
            }}
            className="border border-gray-300 rounded p-2"
            placeholder="End date"
          />
          {(dateRangeStart || dateRangeEnd) && (
            <button
              onClick={() => {
                setDateRangeStart('');
                setDateRangeEnd('');
                setCurrentPage(1);
              }}
              className="px-3 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 text-sm"
            >
              Clear Range
            </button>
          )}
        </div>
        <button
          onClick={exportToExcel}
          disabled={exporting || filteredTransactions.length === 0}
          className="ml-auto flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          {exporting ? 'Exporting...' : 'Export to Excel'}
        </button>
      </div>

      {/* Transaction list - expanded card, 10+ columns */}
      <div className="bg-white shadow-md rounded-lg overflow-x-auto w-full max-w-[1600px] mx-auto">
        <table className="min-w-full divide-y divide-gray-200 table-fixed lg:table-auto">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[70px]">Order ID</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">Batch Number</th>
              {role !== 'customer' && (
                <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[120px]">Customer Name</th>
              )}
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">Product</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                <div className="flex items-center gap-1">
                  Amount
                  <Tooltip content="Transaction amount from PTS when order was printed" />
                </div>
              </th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[70px]">
                <div className="flex items-center gap-1">
                  Volume
                  <Tooltip content="Volume of fuel received from PTS" />
                </div>
              </th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">
                <div className="flex items-center gap-1">
                  Volume Remaining
                  <Tooltip content="Remaining volume to be filled. 0 means order is complete." />
                </div>
              </th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[70px]">
                <div className="flex items-center gap-1">
                  Price
                  <Tooltip content="Price per liter from PTS" />
                </div>
              </th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">Order Status</th>
              {/* <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[120px]">Receipt Date</th> */}
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">TRA Badge</th>
              <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {currentTransactions.map((transaction) => (
              <tr key={transaction.order_id}>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{transaction.order_id}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{transaction.batch_number || transaction.order_batch_number || '—'}</td>
                {role !== 'customer' && (
                  <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{transaction.customer_name}</td>
                )}
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{transaction.product_name || '—'}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatAmount(transaction.amount)}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{formatVolume(transaction.volume)}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm">
                  {(() => {
                    const orderCompleted = isOrderCompleted(transaction);
                    const volumeRemain = parseFloat(transaction.volume_remain) || 0;
                    const showComplete = orderCompleted || volumeRemain === 0;
                    return (
                      <div className="flex items-center">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                          showComplete
                            ? 'bg-green-100 text-green-800 border border-green-300'
                            : 'bg-yellow-100 text-yellow-800 border-2 border-yellow-400 font-bold'
                        }`}>
                          {showComplete ? (
                            <><CheckCircle className="w-3 h-3 mr-1" /> Complete</>
                          ) : (
                            <><AlertTriangle className="w-3 h-3 mr-1" /> {formatVolume(volumeRemain)}L</>
                          )}
                        </span>
                      </div>
                    );
                  })()}
                </td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">{formatPrice(transaction.price)}</td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                  <StatusBadge 
                    status={transaction.order_status === 'processed' ? 'completed' : (transaction.order_status || 'unknown')} 
                    size="sm"
                  />
                </td>
                {/* <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">
                  {transaction.receptdatetime ? new Date(transaction.receptdatetime).toLocaleString() : 'N/A'}
                </td> */}
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">
                  {(() => {
                    // support multiple possible field names from backend
                    const receiptCode = transaction.receiptcode ?? transaction.Receiptcode ?? transaction.ReceiptCode ?? transaction.ReceiptCode ?? '';
                    // accept multiple capitalisation/typos commonly seen in backend responses
                    const receiptDateRaw = transaction.ReceiptDateTime ?? transaction.receiptDateTime ?? transaction.ReceptDateTime ?? transaction.receptDateTime ?? transaction.receptdatetime ?? transaction.receiptDate ?? '';

                    // derive HHMMSS from receipt date/time (remove year)
                    let hhmmss = '';
                    if (receiptDateRaw) {
                      const d = new Date(receiptDateRaw);
                      if (!isNaN(d.getTime())) {
                        const pad = (n: number) => String(n).padStart(2, '0');
                        hhmmss = `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
                      } else {
                        // fallback: try to extract time portion from string like "YYYY-MM-DDTHH:MM:SS"
                        const m = String(receiptDateRaw).match(/T?(\d{2}):(\d{2}):(\d{2})/);
                        if (m) hhmmss = `${m[1]}${m[2]}${m[3]}`;
                      }
                    }
                     
                    const traUrl = receiptCode ? `https://verify.tra.go.tz/${encodeURIComponent(receiptCode)}${hhmmss ? `_${hhmmss}` : ''}` : '#';

                    return (
                      <a
                        href={traUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-green-700 bg-green-50 px-1.5 py-0.5 rounded-full inline-block hover:bg-green-100 transition-colors"
                        onClick={(e) => {
                          if (traUrl === '#') {
                            e.preventDefault();
                            return;
                          }
                          // open safely in a new window
                          e.preventDefault();
                          try {
                            const w = window.open(traUrl, '_blank');
                            if (w) w.opener = null;
                          } catch {
                            window.location.href = traUrl;
                          }
                        }}
                      >
                        TRA Badge
                      </a>
                    );
                  })()}
                </td>
                <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-xs lg:text-sm text-gray-900">
                  <div className="flex items-center space-x-2">
                    <button 
                      onClick={() => handleViewTransaction(transaction)} 
                      className="text-blue-600 hover:text-blue-800"
                      title="View Details"
                    >
                      <Eye className="w-5 h-5" />
                    </button>
                    {(() => {
                      const orderStatus = transaction.order_status || 'unknown';
                      const displayStatus = orderStatus === 'processed' ? 'completed' : orderStatus;
                      const isCompleted = displayStatus === 'completed';
                      
                      if (isCompleted) {
                        return (
                          <button 
                            onClick={() => {
                              setEditingOrder(transaction);
                              setEditVolume(transaction.volume_remain?.toString() || '0');
                            }}
                            className="text-green-600 hover:text-green-800"
                            title="Edit Volume Remaining"
                          >
                            <Pencil className="w-5 h-5" />
                          </button>
                        );
                      }
                      return null;
                    })()}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-center mt-4">
        {Array.from({ length: totalPages }, (_, index) => (
          <button
            key={index + 1}
            onClick={() => handlePageChange(index + 1)}
            className={`mx-1 px-3 py-1 rounded ${currentPage === index + 1 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-800'}`}
          >
            {index + 1}
          </button>
        ))}
      </div>

      {selectedTransaction && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 max-w-lg w-full mx-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Transaction Details</h2>
              <button 
                onClick={closeModal}
                className="text-gray-500 hover:text-gray-700 text-2xl font-bold"
              >
                ×
              </button>
            </div>
            
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-500">Order ID</p>
                  <p className="text-sm font-semibold">{selectedTransaction.order_id}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Batch Number</p>
                  <p className="text-sm font-semibold">{selectedTransaction.batch_number}</p>
                </div>
              </div>
              
              {role !== 'customer' && (
                <div>
                  <p className="text-sm font-medium text-gray-500">Customer Name</p>
                  <p className="text-sm font-semibold">{selectedTransaction.customer_name || 'N/A'}</p>
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-500">Amount</p>
                  <p className="text-sm font-semibold">{formatAmount(selectedTransaction.amount)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Volume</p>
                  <p className="text-sm font-semibold">{formatVolume(selectedTransaction.volume)}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-500">Volume Remaining</p>
                  {(() => {
                    const volumeRemain = parseFloat(selectedTransaction.volume_remain) || 0;
                    const isCompleted = volumeRemain === 0;
                    return (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mt-1 ${
                        isCompleted 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {isCompleted ? 'Complete (0)' : formatVolume(volumeRemain)}
                      </span>
                    );
                  })()}
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Price</p>
                  <p className="text-sm font-semibold">{formatPrice(selectedTransaction.price)}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-gray-500">Order Status</p>
                  {(() => {
                    const orderStatus = selectedTransaction.order_status || 'unknown';
                    const volumeRemain = parseFloat(selectedTransaction.volume_remain) || 0;
                    // Normalize processed to completed for display
                    const displayStatus = orderStatus === 'processed' ? 'completed' : orderStatus;
                    const isCompleted = volumeRemain === 0 || displayStatus === 'completed';
                    return (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium mt-1 ${
                        isCompleted 
                          ? 'bg-green-100 text-green-800' 
                          : displayStatus === 'active'
                          ? 'bg-blue-100 text-blue-800'
                          : displayStatus === 'processing'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {displayStatus.charAt(0).toUpperCase() + displayStatus.slice(1)}
                      </span>
                    );
                  })()}
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Pump ID</p>
                  <p className="text-sm font-semibold">{selectedTransaction.pump_id || 'N/A'}</p>
                </div>
              </div>
              
              <div>
                <p className="text-sm font-medium text-gray-500">Receipt Date</p>
                <p className="text-sm font-semibold">
                  {selectedTransaction.receptdatetime 
                    ? new Date(selectedTransaction.receptdatetime).toLocaleString() 
                    : 'N/A'}
                </p>
              </div>
              
              {selectedTransaction.discount_rate && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Discount Rate</p>
                    <p className="text-sm font-semibold">{selectedTransaction.discount_rate}%</p>
                  </div>
                  {selectedTransaction.discount_total && (
                    <div>
                      <p className="text-sm font-medium text-gray-500">Discount Total</p>
                      <p className="text-sm font-semibold">{formatAmount(selectedTransaction.discount_total)}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            <div className="mt-6 pt-4 border-t">
              <button 
                onClick={closeModal} 
                className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Volume Modal */}
      {editingOrder && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-lg p-6 max-w-md w-full mx-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Edit Volume Remaining</h2>
              <button 
                onClick={() => {
                  setEditingOrder(null);
                  setEditVolume('');
                }}
                className="text-gray-500 hover:text-gray-700 text-2xl font-bold"
              >
                ×
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Order ID</p>
                <p className="text-sm font-semibold">{editingOrder.order_id}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Batch Number</p>
                <p className="text-sm font-semibold">{editingOrder.batch_number}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Transaction Volume</p>
                <p className="text-sm font-semibold">{formatVolume(editingOrder.volume)} L</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Current Volume Remaining</p>
                <p className="text-sm font-semibold">{formatVolume(editingOrder.volume_remain || 0)} L</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Volume Remaining (L)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editVolume}
                  onChange={(e) => setEditVolume(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter new volume remaining"
                  disabled={editLoading}
                />
                <p className="text-xs text-gray-500 mt-1">Enter 0 if all volume has been delivered</p>
              </div>
            </div>

            <div className="mt-6 flex space-x-3">
              <button
                onClick={() => {
                  setEditingOrder(null);
                  setEditVolume('');
                }}
                disabled={editLoading}
                className="flex-1 px-4 py-2 bg-gray-300 text-gray-700 rounded hover:bg-gray-400 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleEditVolume}
                disabled={editLoading || editVolume === ''}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {editLoading ? 'Updating...' : 'Update Volume Remaining'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransactionList;

