import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store/store';
import { Download, FileSpreadsheet, CreditCard, TrendingUp, TrendingDown, DollarSign, FileText, Plus, Wallet, Building, Smartphone, Pencil, X, Loader2 } from 'lucide-react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
// Removed PDF imports - using Excel only

interface CustomerOrder {
  order_id: number;
  batch_number: string;
  order_date: string;
  expected_total: number;
  paid_amount: number;
  remaining_amount: number;
  payment_status: string;
  transaction_amount: number;
  transaction_volume: number;
  cash_payment: number;
  bank_payment: number;
  mobile_payment: number;
  other_payment?: number;
  product_name: string;
  volume: number;
}

interface CustomerData {
  customer_id: number;
  customer_name: string;
  customer_tin: string;
  email: string;
  location: string;
  status: string;
  orders: CustomerOrder[];
  total_expected: number;
  total_paid: number;
  total_balance: number;
  total_transaction_amount: number;
  assessment: number;
}

const CreditManagement: React.FC = () => {
  const navigate = useNavigate();
  const token = useSelector((state: RootState) => state.auth.token);
  const [customers, setCustomers] = useState<CustomerData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerData | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [exporting, setExporting] = useState(false);
  // Edit payment (correct paid amount) modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [customerForEdit, setCustomerForEdit] = useState<CustomerData | null>(null);
  const [editOrder, setEditOrder] = useState<CustomerOrder | null>(null);
  const [editPaidAmount, setEditPaidAmount] = useState('');
  const [editPaidSubmitting, setEditPaidSubmitting] = useState(false);
  const [editError, setEditError] = useState('');

  useEffect(() => {
    fetchCustomerData();
  }, []);

  const fetchCustomerData = async () => {
    try {
      setLoading(true);
      setError('');

      // Fetch all customers
      const customersResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/customers`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Fetch all orders with payment tracking
      const ordersResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Fetch all payments to calculate accurate totals
      const paymentsResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/payments`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Fetch ALL transactions to calculate expected total (fuel received from PTS)
      let allTransactions: any[] = [];
      let hasMore = true;
      let transactionOffset = 0;
      const transactionLimit = 1000;
      
      while (hasMore) {
        try {
          const transactionsResponse = await axios.get(
            `${import.meta.env.VITE_ROUTE_API_URL}/orders/transactions?limit=${transactionLimit}&offset=${transactionOffset}`, 
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const batch = Array.isArray(transactionsResponse.data) ? transactionsResponse.data : [];
          allTransactions = [...allTransactions, ...batch];
          
          // Check if there are more transactions
          hasMore = batch.length === transactionLimit;
          transactionOffset += transactionLimit;
          
          // Safety limit to prevent infinite loops
          if (transactionOffset > 50000) break;
        } catch (err) {
          console.error('Error fetching transactions:', err);
          hasMore = false;
        }
      }

      const customersData = customersResponse.data;
      const ordersData = ordersResponse.data;
      const paymentsData = paymentsResponse.data;

      // Create a map of order_id to total paid amount from payments table
      const orderPaymentMap: Record<number, number> = {};
      paymentsData.forEach((payment: any) => {
        const orderId = payment.order_id;
        const amount = parseFloat(payment.amount) || 0;
        if (orderId) {
          orderPaymentMap[orderId] = (orderPaymentMap[orderId] || 0) + amount;
        }
      });

      // Create a map of order_id to total transaction amount (fuel received from PTS)
      const orderTransactionMap: Record<number, number> = {};
      allTransactions.forEach((transaction: any) => {
        const orderId = transaction.order_id;
        const amount = parseFloat(transaction.amount) || 0;
        if (orderId) {
          orderTransactionMap[orderId] = (orderTransactionMap[orderId] || 0) + amount;
        }
      });

      // Group orders by customer and calculate totals
      const customersWithOrders: CustomerData[] = customersData.map((customer: any) => {
        // Find orders for this customer
        const customerOrders = ordersData.filter((order: any) => {
          return (
            order.customer_id === customer.customer_id ||
            order.customer_tin === customer.customer_tin ||
            order.customer_name === customer.customer_name
          );
        }).map((order: any) => {
          // Use order.paid_amount from backend (updated by PaymentTracker on payment) as source of truth; fallback to payments sum
          const actualPaidAmount = typeof order.paid_amount === 'number' && order.paid_amount >= 0
            ? order.paid_amount
            : (orderPaymentMap[order.order_id] || 0);
          // Transaction amount = actual fuel received from PTS (only if order is printed); prefer order.transaction_amount if available
          const transactionAmount = typeof order.transaction_amount === 'number' && order.transaction_amount > 0
            ? order.transaction_amount
            : (orderTransactionMap[order.order_id] || 0);
          // Original expected total from order creation
          let originalExpectedTotal = parseFloat(order.expected_total) || 0;
          
          // If expected_total is 0 or missing, calculate it from volume * price
          if (originalExpectedTotal === 0) {
            const volume = parseFloat(order.volume) || parseFloat(order.truck_volume) || 0;
            const price = parseFloat(order.product_price) || parseFloat(order.price) || 0;
            originalExpectedTotal = volume * price;
          }
          
          // Only completed (or processed) orders count for amount; use expected_total as the recorded amount
          const orderStatus = (order.order_status || order.status || '').toString().toLowerCase();
          const isCompleted = orderStatus === 'completed' || orderStatus === 'processed';
          // For completed orders, amount recorded is expected_total (set when order is completed)
          const assessmentExpectedTotal = isCompleted
            ? (parseFloat(order.expected_total) || transactionAmount || originalExpectedTotal)
            : (transactionAmount > 0 ? transactionAmount : originalExpectedTotal);
          // For display: only completed orders contribute to amounts; use expected_total as the amount
          const isPrinted = isCompleted;
          const expectedTotal = isPrinted ? (parseFloat(order.expected_total) || transactionAmount || 0) : 0;
          const remainingAmount = isPrinted ? (assessmentExpectedTotal - actualPaidAmount) : 0;
          const displayPaidAmount = isPrinted ? actualPaidAmount : 0;
          
          return {
            order_id: order.order_id,
            batch_number: order.batch_number,
            order_date: order.order_date,
            expected_total: expectedTotal, // Only transaction amount for printed orders, 0 for unprinted
            paid_amount: displayPaidAmount, // Only paid amount for printed orders, 0 for unprinted
            remaining_amount: remainingAmount, // Balance based on assessment expected (0 for unprinted)
            payment_status: isPrinted 
              ? (actualPaidAmount >= assessmentExpectedTotal && assessmentExpectedTotal > 0 ? 'paid' : actualPaidAmount > 0 ? 'partial' : 'unpaid')
              : 'pending', // Unprinted orders show as pending
            transaction_amount: transactionAmount, // Actual fuel received (0 for unprinted)
            transaction_volume: parseFloat(order.transaction_volume) || 0,
            cash_payment: isPrinted ? (parseFloat(order.cash_payment) || 0) : 0, // From orders table (updated by PaymentTracker)
            bank_payment: isPrinted ? (parseFloat(order.bank_payment) || 0) : 0,
            mobile_payment: isPrinted ? (parseFloat(order.mobile_payment) || 0) : 0,
            product_name: order.product_name || 'N/A',
            volume: parseFloat(order.volume) || 0,
            is_printed: isPrinted, // Flag to indicate if order is printed
            assessment_expected: assessmentExpectedTotal // For assessment calculation
          };
        });

        // Calculate totals:
        // ONLY include printed orders (orders with transactions) in all calculations
        // Unprinted orders should NOT contribute to amounts
        
        // Filter to only printed orders for calculations
        const printedOrders = customerOrders.filter((o: CustomerOrder) => (o as any).is_printed);
        
        // Expected Total = Sum of transaction_amount ONLY from printed orders
        // This is what admin should actually receive (only from printed orders)
        const total_expected = printedOrders.reduce((sum: number, o: CustomerOrder) => {
          return sum + (o.transaction_amount || 0);
        }, 0);
        
        // Total Paid = Sum of payments ONLY from printed orders
        const total_paid = printedOrders.reduce((sum: number, o: CustomerOrder) => sum + o.paid_amount, 0);
        
        // Balance Due = Expected Total - Total Paid (only from printed orders)
        const total_balance = total_expected - total_paid;
        
        // Total transaction amount (actual fuel received - only printed orders)
        const total_transaction_amount = printedOrders.reduce((sum: number, o: CustomerOrder) => {
          return sum + (o.transaction_amount || 0);
        }, 0);
        
        // Assessment = Remaining amount not paid = Expected Total - Total Paid (only from printed orders)
        const assessment = total_expected - total_paid;

        return {
          ...customer,
          orders: customerOrders,
          total_expected,
          total_paid,
          total_balance,
          total_transaction_amount,
          assessment
        };
      });

      setCustomers(customersWithOrders);
      setLoading(false);
    } catch (err) {
      console.error('Error fetching customer data:', err);
      setError('Failed to load customer credit data');
      setLoading(false);
    }
  };

  const fmtNum = (n: number) => (typeof n === 'number' && !Number.isNaN(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : String(n ?? ''));

  // Excel Export Function (replaced PDF)
  const handleExportToExcel = async () => {
    try {
      setExporting(true);

      const exportData = customers.map(customer => ({
        'CUSTOMER_NAME': customer.customer_name,
        'TIN': customer.customer_tin,
        'LOCATION': customer.location,
        'TOTAL_ORDERS': customer.orders.length,
        'PRINTED_ORDERS': customer.orders.filter((o: CustomerOrder) => (o as any).is_printed).length,
        'EXPECTED_TOTAL': fmtNum(customer.total_expected),
        'TOTAL_PAID': fmtNum(customer.total_paid),
        'BALANCE_DUE': fmtNum(customer.total_balance),
        'FUEL_RECEIVED': fmtNum(customer.total_transaction_amount),
        'ASSESSMENT': fmtNum(customer.assessment),
        'CASH_PAID': fmtNum(customer.orders.reduce((sum: number, o: CustomerOrder) => sum + o.cash_payment, 0)),
        'BANK_PAID': fmtNum(customer.orders.reduce((sum: number, o: CustomerOrder) => sum + o.bank_payment, 0)),
        'MOBILE_PAID': fmtNum(customer.orders.reduce((sum: number, o: CustomerOrder) => sum + o.mobile_payment, 0)),
        'STATUS': customer.status
      }));

      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(exportData);

      const columnWidths = [
        { wch: 30 }, { wch: 15 }, { wch: 25 }, { wch: 12 },
        { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 },
        { wch: 15 }, { wch: 15 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }
      ];
      worksheet['!cols'] = columnWidths;

      XLSX.utils.book_append_sheet(workbook, worksheet, 'Credit Assessment');
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      saveAs(data, `credit_assessment_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error('Export error:', err);
      setError('Failed to export to Excel');
    } finally {
      setExporting(false);
    }
  };


  // Excel export for individual customer (Order Payments / Expense Report)
  const handleExportCustomerExcel = (customer: CustomerData) => {
    try {
      setExporting(true);

      const exportData = customer.orders.map((order: CustomerOrder) => ({
        'BATCH_NUMBER': (order.batch_number || '').replace(/^Nambis-/i, 'Riyakh-'),
        'ORDER_DATE': order.order_date ? new Date(order.order_date).toLocaleDateString('en-GB') : '',
        'PRODUCT': order.product_name || '',
        'VOLUME_L': typeof order.volume === 'number' ? order.volume.toFixed(2) : (order.volume || 0),
        'EXPECTED_TOTAL': fmtNum(order.expected_total || 0),
        'PAID_AMOUNT': fmtNum(order.paid_amount || 0),
        'BALANCE': fmtNum(order.remaining_amount || 0),
        'TRANSACTION_AMOUNT': fmtNum(order.transaction_amount || 0),
        'FUEL_RECEIVED': fmtNum(order.transaction_amount || 0),
        'PAYMENT_STATUS': order.payment_status || '',
        'CASH_PAYMENT': fmtNum(order.cash_payment || 0),
        'BANK_PAYMENT': fmtNum(order.bank_payment || 0),
        'MOBILE_PAYMENT': fmtNum(order.mobile_payment || 0),
        'IS_PRINTED': (order as any).is_printed ? 'Yes' : 'No'
      }));

      const summaryRow = {
        'BATCH_NUMBER': 'TOTAL',
        'ORDER_DATE': '',
        'PRODUCT': '',
        'VOLUME_L': '',
        'EXPECTED_TOTAL': fmtNum(customer.total_expected),
        'PAID_AMOUNT': fmtNum(customer.total_paid),
        'BALANCE': fmtNum(customer.total_balance),
        'TRANSACTION_AMOUNT': fmtNum(customer.total_transaction_amount),
        'FUEL_RECEIVED': fmtNum(customer.total_transaction_amount),
        'PAYMENT_STATUS': '',
        'CASH_PAYMENT': fmtNum(customer.orders.reduce((sum: number, o: CustomerOrder) => sum + o.cash_payment, 0)),
        'BANK_PAYMENT': fmtNum(customer.orders.reduce((sum: number, o: CustomerOrder) => sum + o.bank_payment, 0)),
        'MOBILE_PAYMENT': fmtNum(customer.orders.reduce((sum: number, o: CustomerOrder) => sum + o.mobile_payment, 0)),
        'IS_PRINTED': ''
      };
      
      exportData.push(summaryRow as any);

      const normalizedData = exportData.map((row: any) => ({
        'BATCH_NUMBER': row.BATCH_NUMBER || '',
        'ORDER_DATE': row.ORDER_DATE || '',
        'PRODUCT': row.PRODUCT || '',
        'VOLUME_L': row.VOLUME_L ?? '',
        'EXPECTED_TOTAL': row.EXPECTED_TOTAL ?? '',
        'PAID_AMOUNT': row.PAID_AMOUNT ?? '',
        'BALANCE': row.BALANCE ?? '',
        'TRANSACTION_AMOUNT': row.TRANSACTION_AMOUNT ?? '',
        'FUEL_RECEIVED': row.FUEL_RECEIVED ?? '',
        'PAYMENT_STATUS': row.PAYMENT_STATUS || '',
        'CASH_PAYMENT': row.CASH_PAYMENT ?? '',
        'BANK_PAYMENT': row.BANK_PAYMENT ?? '',
        'MOBILE_PAYMENT': row.MOBILE_PAYMENT ?? '',
        'IS_PRINTED': row.IS_PRINTED || 'No'
      }));

      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(normalizedData);

      // Set column widths to ensure all columns are visible
      const columnWidths = [
        { wch: 18 }, // BATCH_NUMBER
        { wch: 12 }, // ORDER_DATE
        { wch: 15 }, // PRODUCT
        { wch: 12 }, // VOLUME_L
        { wch: 18 }, // EXPECTED_TOTAL
        { wch: 15 }, // PAID_AMOUNT
        { wch: 15 }, // BALANCE
        { wch: 20 }, // TRANSACTION_AMOUNT
        { wch: 18 }, // FUEL_RECEIVED
        { wch: 15 }, // PAYMENT_STATUS
        { wch: 15 }, // CASH_PAYMENT
        { wch: 15 }, // BANK_PAYMENT
        { wch: 15 }, // MOBILE_PAYMENT
        { wch: 12 }  // IS_PRINTED
      ];
      worksheet['!cols'] = columnWidths;

      XLSX.utils.book_append_sheet(workbook, worksheet, `${customer.customer_name.substring(0, 31)}`);
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      saveAs(data, `${customer.customer_name.replace(/\s+/g, '_')}_assessment_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error('Excel export error:', err);
      setError('Failed to export customer details to Excel');
    } finally {
      setExporting(false);
    }
  };

  const handleCorrectPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editOrder || !token) return;
    const amount = parseFloat(editPaidAmount);
    if (Number.isNaN(amount) || amount < 0) {
      setEditError('Please enter a valid paid amount (number ≥ 0).');
      return;
    }
    setEditPaidSubmitting(true);
    setEditError('');
    try {
      await axios.patch(
        `${import.meta.env.VITE_ROUTE_API_URL}/admin/orders/${editOrder.order_id}/correct-paid`,
        { paid_amount: amount },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchCustomerData();
      setShowEditModal(false);
      setCustomerForEdit(null);
      setEditOrder(null);
      setEditPaidAmount('');
    } catch (err: any) {
      setEditError(err.response?.data?.message || 'Failed to update paid amount.');
    } finally {
      setEditPaidSubmitting(false);
    }
  };

  // Calculate totals
  const totalExpected = customers.reduce((sum, c) => sum + c.total_expected, 0);
  const totalPaid = customers.reduce((sum, c) => sum + c.total_paid, 0);
  const totalBalance = customers.reduce((sum, c) => sum + c.total_balance, 0);
  const totalFuelReceived = customers.reduce((sum, c) => sum + c.total_transaction_amount, 0);
  const totalAssessment = customers.reduce((sum, c) => sum + c.assessment, 0);
  // Only count printed orders (orders with transactions)
  const totalOrders = customers.reduce((sum, c) => sum + c.orders.filter((o: CustomerOrder) => (o as any).is_printed).length, 0);
  const paidOrders = customers.reduce((sum, c) => sum + c.orders.filter((o: CustomerOrder) => (o as any).is_printed && o.payment_status === 'paid').length, 0);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
        <span className="ml-2">Loading credit data...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mt-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight mb-2">Credit Management</h1>
          <p className="text-gray-600 text-base">Track customer payments, balances, and assessments</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => navigate('/dashboard/payments/create')}
            className="inline-flex items-center px-5 py-2.5 border border-transparent rounded-xl text-white bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 transition-all duration-200 shadow-md hover:shadow-lg transform hover:-translate-y-0.5 font-medium"
          >
            <Plus className="h-4 w-4 mr-2" />
            Record Payment
          </button>
          <button
            onClick={handleExportToExcel}
            disabled={exporting}
            className="inline-flex items-center px-5 py-2.5 border border-gray-300 rounded-xl text-gray-700 bg-white hover:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </button>
          <button
            onClick={handleExportToExcel}
            disabled={exporting}
            className="inline-flex items-center px-5 py-2.5 border border-gray-300 rounded-xl text-gray-700 bg-white hover:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed font-medium"
          >
            <Download className="h-4 w-4 mr-2" />
            {exporting ? 'Exporting...' : 'Export Excel'}
          </button>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 text-red-800 px-6 py-4 rounded-lg shadow-sm relative animate-slide-down">
          <div className="flex items-center">
            <svg className="w-5 h-5 mr-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span className="flex-1">{error}</span>
            <button onClick={() => setError('')} className="ml-4 text-red-500 hover:text-red-700 transition-colors">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
        <div className="bg-white p-6 rounded-2xl shadow-soft border border-gray-100 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center">
            <div className="p-3 bg-blue-50 rounded-xl">
              <CreditCard className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 mb-1">Total Orders</p>
              <p className="text-2xl font-bold text-gray-900">{totalOrders}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-2xl shadow-soft border border-gray-100 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center">
            <div className="p-3 bg-gray-50 rounded-xl">
              <DollarSign className="h-6 w-6 text-gray-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 mb-1">Expected Total</p>
              <p className="text-2xl font-bold text-gray-900">TZS {totalExpected.toLocaleString()}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-2xl shadow-soft border border-gray-100 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center">
            <div className="p-3 bg-green-50 rounded-xl">
              <TrendingUp className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 mb-1">Total Paid</p>
              <p className="text-2xl font-bold text-green-600">TZS {totalPaid.toLocaleString()}</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-2xl shadow-soft border border-gray-100 hover:shadow-medium transition-all duration-200">
          <div className="flex items-center">
            <div className="p-3 bg-red-50 rounded-xl">
              <TrendingDown className="h-6 w-6 text-red-600" />
            </div>
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-600 mb-1">Balance Due</p>
              <p className="text-2xl font-bold text-red-600">TZS {totalBalance.toLocaleString()}</p>
            </div>
          </div>
        </div>
        
        <div className={`p-6 rounded-2xl shadow-soft border transition-all duration-200 ${totalAssessment > 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
          <div className="flex items-center">
            <div className={`p-3 rounded-xl ${totalAssessment > 0 ? 'bg-red-100' : 'bg-green-100'}`}>
              <Wallet className={`h-6 w-6 ${totalAssessment > 0 ? 'text-red-600' : 'text-green-600'}`} />
            </div>
            <div className="ml-4">
              <p className={`text-sm font-medium mb-1 ${totalAssessment > 0 ? 'text-red-800' : 'text-green-800'}`}>Assessment</p>
              <p className={`text-2xl font-bold ${totalAssessment > 0 ? 'text-red-700' : 'text-green-700'}`}>TZS {totalAssessment.toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Method Breakdown Summary — Cash + Bank + Mobile + Other = Total Paid */}
      {(() => {
        const totalCash = customers.reduce((sum, c) => sum + c.orders.reduce((s: number, o: CustomerOrder) => s + (o.cash_payment || 0), 0), 0);
        const totalBank = customers.reduce((sum, c) => sum + c.orders.reduce((s: number, o: CustomerOrder) => s + (o.bank_payment || 0), 0), 0);
        const totalMobile = customers.reduce((sum, c) => sum + c.orders.reduce((s: number, o: CustomerOrder) => s + (o.mobile_payment || 0), 0), 0);
        const totalOtherStored = customers.reduce((sum, c) => sum + c.orders.reduce((s: number, o: CustomerOrder) => s + (o.other_payment ?? 0), 0), 0);
        const totalPaidFromOrders = customers.reduce((sum, c) => sum + c.total_paid, 0);
        const otherDisplay = totalOtherStored > 0 ? totalOtherStored : Math.max(0, totalPaidFromOrders - totalCash - totalBank - totalMobile);
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-2xl border border-green-200 shadow-soft hover:shadow-medium transition-all duration-200">
              <div className="flex items-center mb-3">
                <div className="p-2.5 bg-green-200 rounded-lg mr-3">
                  <Wallet className="h-5 w-5 text-green-700" />
                </div>
                <span className="font-semibold text-green-800 text-base">Cash Payments</span>
              </div>
              <p className="text-3xl font-bold text-green-700">
                TZS {totalCash.toLocaleString()}
              </p>
            </div>
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-2xl border border-blue-200 shadow-soft hover:shadow-medium transition-all duration-200">
              <div className="flex items-center mb-3">
                <div className="p-2.5 bg-blue-200 rounded-lg mr-3">
                  <Building className="h-5 w-5 text-blue-700" />
                </div>
                <span className="font-semibold text-blue-800 text-base">Bank Payments</span>
              </div>
              <p className="text-3xl font-bold text-blue-700">
                TZS {totalBank.toLocaleString()}
              </p>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-2xl border border-purple-200 shadow-soft hover:shadow-medium transition-all duration-200">
              <div className="flex items-center mb-3">
                <div className="p-2.5 bg-purple-200 rounded-lg mr-3">
                  <Smartphone className="h-5 w-5 text-purple-700" />
                </div>
                <span className="font-semibold text-purple-800 text-base">Mobile Payments</span>
              </div>
              <p className="text-3xl font-bold text-purple-700">
                TZS {totalMobile.toLocaleString()}
              </p>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-amber-100 p-6 rounded-2xl border border-amber-200 shadow-soft hover:shadow-medium transition-all duration-200">
              <div className="flex items-center mb-3">
                <div className="p-2.5 bg-amber-200 rounded-lg mr-3">
                  <CreditCard className="h-5 w-5 text-amber-700" />
                </div>
                <span className="font-semibold text-amber-800 text-base">Other (Card/Cheque)</span>
              </div>
              <p className="text-3xl font-bold text-amber-700">
                TZS {otherDisplay.toLocaleString()}
              </p>
              {otherDisplay > 0 && totalOtherStored === 0 && (
                <p className="text-xs text-amber-600 mt-1">Reconciled from Total Paid − Cash − Bank − Mobile</p>
              )}
            </div>
          </div>
        );
      })()}

      {/* Customers Table */}
      <div className="bg-white shadow-lg rounded-2xl overflow-hidden border border-gray-200">
        <div className="px-6 py-5 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white">
          <h3 className="text-xl font-bold text-gray-900 mb-1">Customer Payment Summary</h3>
          <p className="text-sm text-gray-600 font-medium">{customers.length} customers | {paidOrders}/{totalOrders} orders fully paid</p>
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Customer</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">Orders</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Expected</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Paid</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Balance</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-yellow-700 uppercase tracking-wider">Fuel Received</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-orange-700 uppercase tracking-wider">Assessment</th>
                <th className="px-6 py-4 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {customers.length > 0 ? customers.map((customer) => (
                <tr key={customer.customer_id} className="hover:bg-gray-50/50 transition-colors duration-150">
                  <td className="px-6 py-5">
                    <div>
                      <div className="text-sm font-semibold text-gray-900 mb-1">{customer.customer_name}</div>
                      <div className="text-xs text-gray-500 font-medium">TIN: {customer.customer_tin}</div>
                      <div className="text-xs text-gray-500">{customer.location}</div>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gray-100 text-sm font-semibold text-gray-700">
                      {customer.orders.filter((o: CustomerOrder) => (o as any).is_printed).length}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <span className="text-sm font-semibold text-gray-900">TZS {customer.total_expected.toLocaleString()}</span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <span className="text-sm font-semibold text-green-600">TZS {customer.total_paid.toLocaleString()}</span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <span className={`inline-flex px-3 py-1.5 text-xs font-semibold rounded-lg ${
                      customer.total_balance > 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'
                    }`}>
                      TZS {customer.total_balance.toLocaleString()}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <span className="text-sm font-semibold text-yellow-700">TZS {customer.total_transaction_amount.toLocaleString()}</span>
                  </td>
                  <td className="px-6 py-5 text-right">
                    <span className={`inline-flex px-3 py-1.5 text-xs font-semibold rounded-lg ${
                      customer.assessment > 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'
                    }`}>
                      TZS {customer.assessment.toLocaleString()}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <div className="flex items-center justify-center space-x-3">
                      <button
                        onClick={() => {
                          setSelectedCustomer(customer);
                          setShowDetails(true);
                        }}
                        className="text-primary-600 hover:text-primary-700 font-medium text-sm transition-colors duration-200"
                      >
                        View Details
                      </button>
                      <span className="text-gray-300">|</span>
                      <button
                        onClick={() => handleExportCustomerExcel(customer)}
                        className="text-green-600 hover:text-green-700 font-medium text-sm transition-colors duration-200"
                      >
                        Excel
                      </button>
                      <span className="text-gray-300">|</span>
                      <button
                        onClick={() => {
                          setEditError('');
                          setCustomerForEdit(customer);
                          setEditOrder(null);
                          setEditPaidAmount('');
                          setShowEditModal(true);
                        }}
                        className="text-blue-600 hover:text-blue-700 font-medium text-sm transition-colors duration-200 inline-flex items-center gap-1"
                        title="Edit payment (correct paid amount)"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                    No customer data found.
                  </td>
                </tr>
              )}
            </tbody>
            {/* Totals Row */}
            <tfoot className="bg-gradient-to-r from-gray-50 to-gray-100 border-t-2 border-gray-300">
              <tr>
                <td className="px-6 py-4 text-sm font-bold text-gray-900">TOTAL</td>
                <td className="px-6 py-4 text-sm text-center font-bold text-gray-900">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-gray-200">{totalOrders}</span>
                </td>
                <td className="px-6 py-4 text-sm text-right font-bold text-gray-900">TZS {totalExpected.toLocaleString()}</td>
                <td className="px-6 py-4 text-sm text-right font-bold text-green-700">TZS {totalPaid.toLocaleString()}</td>
                <td className="px-6 py-4 text-sm text-right font-bold text-red-700">TZS {totalBalance.toLocaleString()}</td>
                <td className="px-6 py-4 text-sm text-right font-bold text-yellow-700">TZS {totalFuelReceived.toLocaleString()}</td>
                <td className="px-6 py-4 text-sm text-right font-bold text-orange-700">TZS {totalAssessment.toLocaleString()}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Customer Details Modal */}
      {showDetails && selectedCustomer && (
        <div className="fixed inset-0 flex items-center justify-center z-50 p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowDetails(false)}></div>
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-6xl mx-auto p-8 z-10 max-h-[90vh] overflow-y-auto animate-slide-up">
            <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-200">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-1">{selectedCustomer.customer_name}</h2>
                <p className="text-sm text-gray-600">Payment Details & Transaction History</p>
              </div>
              <button
                onClick={() => setShowDetails(false)}
                className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-all duration-200"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            {/* Summary boxes */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 p-5 rounded-xl border border-gray-200 shadow-soft">
                <p className="text-sm font-medium text-gray-600 mb-2">Expected Total</p>
                <p className="text-2xl font-bold text-gray-900">TZS {selectedCustomer.total_expected.toLocaleString()}</p>
              </div>
              <div className="bg-gradient-to-br from-green-50 to-green-100 p-5 rounded-xl border border-green-200 shadow-soft">
                <p className="text-sm font-medium text-green-700 mb-2">Total Paid</p>
                <p className="text-2xl font-bold text-green-700">TZS {selectedCustomer.total_paid.toLocaleString()}</p>
              </div>
              <div className="bg-gradient-to-br from-red-50 to-red-100 p-5 rounded-xl border border-red-200 shadow-soft">
                <p className="text-sm font-medium text-red-700 mb-2">Balance Due</p>
                <p className="text-2xl font-bold text-red-700">TZS {selectedCustomer.total_balance.toLocaleString()}</p>
              </div>
              <div className={`p-5 rounded-xl border shadow-soft ${selectedCustomer.assessment > 0 ? 'bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200' : 'bg-gradient-to-br from-green-50 to-green-100 border-green-200'}`}>
                <p className={`text-sm font-medium mb-2 ${selectedCustomer.assessment > 0 ? 'text-orange-700' : 'text-green-700'}`}>Assessment</p>
                <p className={`text-2xl font-bold ${selectedCustomer.assessment > 0 ? 'text-orange-700' : 'text-green-700'}`}>TZS {selectedCustomer.assessment.toLocaleString()}</p>
              </div>
            </div>
            
            {/* Orders table */}
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-5 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Date</th>
                    <th className="px-5 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Batch</th>
                    <th className="px-5 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Product</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Volume</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Expected</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-green-700 uppercase tracking-wider">Cash</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-blue-700 uppercase tracking-wider">Bank</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-purple-700 uppercase tracking-wider">Mobile</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Paid</th>
                    <th className="px-5 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Balance</th>
                    <th className="px-5 py-4 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {selectedCustomer.orders.map((order) => (
                    <tr key={order.order_id} className="hover:bg-gray-50/50 transition-colors duration-150">
                      <td className="px-5 py-4 text-sm font-medium text-gray-900">
                        {new Date(order.order_date).toLocaleDateString('en-GB', { 
                          year: 'numeric', 
                          month: 'short', 
                          day: 'numeric' 
                        })}
                      </td>
                      <td className="px-5 py-4 text-sm font-medium text-gray-900">{order.batch_number}</td>
                      <td className="px-5 py-4 text-sm font-medium text-gray-900">{order.product_name}</td>
                      <td className="px-5 py-4 text-sm text-right font-medium text-gray-900">{order.volume.toFixed(2)} L</td>
                      <td className="px-5 py-4 text-sm text-right font-semibold text-gray-900">
                        TZS {order.expected_total.toLocaleString()}
                      </td>
                      <td className="px-5 py-4 text-sm text-right font-medium text-green-700">
                        {order.cash_payment > 0 ? `TZS ${order.cash_payment.toLocaleString()}` : <span className="text-gray-400">-</span>}
                      </td>
                      <td className="px-5 py-4 text-sm text-right font-medium text-blue-700">
                        {order.bank_payment > 0 ? `TZS ${order.bank_payment.toLocaleString()}` : <span className="text-gray-400">-</span>}
                      </td>
                      <td className="px-5 py-4 text-sm text-right font-medium text-purple-700">
                        {order.mobile_payment > 0 ? `TZS ${order.mobile_payment.toLocaleString()}` : <span className="text-gray-400">-</span>}
                      </td>
                      <td className="px-5 py-4 text-sm text-right font-semibold text-gray-900">
                        TZS {order.paid_amount.toLocaleString()}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span className={`inline-flex px-3 py-1.5 text-xs font-semibold rounded-lg ${
                          order.remaining_amount > 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'
                        }`}>
                          TZS {order.remaining_amount.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className={`inline-flex px-3 py-1.5 text-xs font-semibold rounded-lg ${
                          order.payment_status === 'paid' ? 'bg-green-50 text-green-700 border border-green-200' :
                          order.payment_status === 'partial' ? 'bg-yellow-50 text-yellow-700 border border-yellow-200' :
                          'bg-red-50 text-red-700 border border-red-200'
                        }`}>
                          {order.payment_status.toUpperCase()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gradient-to-r from-gray-50 to-gray-100 border-t-2 border-gray-300">
                  <tr>
                    <td colSpan={3} className="px-5 py-4 text-sm font-bold text-gray-900">TOTAL</td>
                    <td className="px-5 py-4 text-sm text-right font-bold text-gray-900">
                      {selectedCustomer.orders.reduce((sum, o) => sum + o.volume, 0).toFixed(2)} L
                    </td>
                    <td className="px-5 py-4 text-sm text-right font-bold text-gray-900">
                      TZS {selectedCustomer.total_expected.toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-sm text-right font-bold text-green-700">
                      TZS {selectedCustomer.orders.reduce((sum, o) => sum + o.cash_payment, 0).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-sm text-right font-bold text-blue-700">
                      TZS {selectedCustomer.orders.reduce((sum, o) => sum + o.bank_payment, 0).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-sm text-right font-bold text-purple-700">
                      TZS {selectedCustomer.orders.reduce((sum, o) => sum + o.mobile_payment, 0).toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-sm text-right font-bold text-gray-900">
                      TZS {selectedCustomer.total_paid.toLocaleString()}
                    </td>
                    <td className="px-5 py-4 text-sm text-right font-bold text-red-700">
                      TZS {selectedCustomer.total_balance.toLocaleString()}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
            
            <div className="mt-8 flex justify-end space-x-3 pt-6 border-t border-gray-200">
              <button
                onClick={() => handleExportCustomerExcel(selectedCustomer)}
                className="inline-flex items-center px-5 py-2.5 border border-gray-300 rounded-xl text-gray-700 bg-white hover:bg-gray-50 transition-all duration-200 shadow-sm hover:shadow-md font-medium"
              >
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Export Excel
              </button>
              <button
                onClick={() => setShowDetails(false)}
                className="px-5 py-2.5 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-all duration-200 shadow-sm hover:shadow-md font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit payment modal (correct paid amount per order) */}
      {showEditModal && customerForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-lg font-semibold text-gray-900">Edit payment – {customerForEdit.customer_name}</h2>
              <button
                onClick={() => { setShowEditModal(false); setCustomerForEdit(null); setEditOrder(null); setEditPaidAmount(''); setEditError(''); }}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCorrectPaid} className="p-4 space-y-4">
              <p className="text-sm text-gray-600">Select an order and enter the <strong>correct total paid amount</strong> for that order. This replaces the current total (do not add on top). E.g. if the customer actually paid 60,000 in total, enter 60000.</p>
              {editError && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{editError}</div>}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Order</label>
                <select
                  value={editOrder?.order_id ?? ''}
                  onChange={(e) => {
                    const id = e.target.value ? parseInt(e.target.value, 10) : 0;
                    const order = customerForEdit.orders.find((o) => o.order_id === id) ?? null;
                    setEditOrder(order);
                    setEditPaidAmount(order ? String(order.paid_amount) : '');
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="">Select order</option>
                  {customerForEdit.orders.map((o) => (
                    <option key={o.order_id} value={o.order_id}>
                      #{o.order_id} · {o.batch_number} · Paid TZS {o.paid_amount.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Correct paid amount (TZS)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={editPaidAmount}
                  onChange={(e) => setEditPaidAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="0"
                  disabled={!editOrder}
                />
                {editOrder && (
                  <p className="mt-1 text-xs text-gray-500">Current paid: TZS {editOrder.paid_amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                )}
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowEditModal(false); setCustomerForEdit(null); setEditOrder(null); setEditPaidAmount(''); setEditError(''); }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editPaidSubmitting || !editOrder}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {editPaidSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {editPaidSubmitting ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CreditManagement;
