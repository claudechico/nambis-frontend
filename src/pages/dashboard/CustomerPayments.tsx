import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { DollarSign, CreditCard, FileText, Loader2, ChevronDown, ChevronUp, Package, Search, Wallet, Building, Smartphone, X, Download, Info, Printer, Eye, Plus, CheckCircle, Clock, Calendar, Upload } from 'lucide-react';
import * as XLSX from 'xlsx';

interface CustomerPayment {
  payment_id: number;
  order_id: number;
  batch_number: string;
  payment_batch_number?: string;
  amount: number;
  batch_total_amount?: number;
  order_ids_in_batch?: number[];
  orders_in_batch_count?: number;
  is_batch_payment?: boolean;
  payment_method: string;
  reference: string;
  notes: string;
  payment_date: string;
  created_at: string;
  payment_proof_original_name?: string | null;
}

interface OrderPayment {
  order_id: number;
  batch_number: string;
  product_name: string;
  total_volume: number;
  expected_total: number;
  transaction_amount: number; // Amount from PTS (fuel received)
  total_paid: number;
  remaining_amount: number;
  payment_status: string;
  payment_completion_percentage: number;
  receipt_codes: string | null; // Receipt codes from PTS
  created_at: string;
}

interface Pagination {
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

interface CustomerOption {
  customer_id: number;
  customer_name: string;
}

const CustomerPayments: React.FC = () => {
  const { token, role } = useSelector((state: RootState) => state.auth);
  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [orders, setOrders] = useState<OrderPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'payments' | 'orders'>('payments');
  const [summary, setSummary] = useState({
    total_paid: 0,
    total_remaining: 0,
    paid_orders: 0,
    partial_orders: 0,
    unpaid_orders: 0
  });
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    limit: 50,
    offset: 0,
    has_more: false
  });
  const [page, setPage] = useState(1);
  const [expandedBatches, setExpandedBatches] = useState<Set<string>>(new Set());
  const [searchFilters, setSearchFilters] = useState({
    reference: '',
    batchNumber: '',
    paymentId: ''
  });
  const [showSearch, setShowSearch] = useState(false);
  const [paymentMethodSummary, setPaymentMethodSummary] = useState({
    cash: 0,
    bank: 0,
    mobile: 0
  });
  const [allTransactions, setAllTransactions] = useState<any[]>([]);
  const [exporting, setExporting] = useState(false);
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderPayment | null>(null);
  const [payForm, setPayForm] = useState({ amount: 0, payment_method: 'cash', reference: '', notes: '', invoice_number: '' });
  const [payProofFile, setPayProofFile] = useState<File | null>(null);
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [extractingInvoice, setExtractingInvoice] = useState(false);
  const [isBulkPay, setIsBulkPay] = useState(false);
  const [bulkOrders, setBulkOrders] = useState<OrderPayment[]>([]);
  // Filter by customer (admin/super_admin) and search by batch/order ID
  const [customersList, setCustomersList] = useState<CustomerOption[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  // Edit paid amount (super_admin only)
  const [showEditPaidModal, setShowEditPaidModal] = useState(false);
  const [orderForEdit, setOrderForEdit] = useState<OrderPayment | null>(null);
  const [editPaidAmount, setEditPaidAmount] = useState('');
  const [editPaidSubmitting, setEditPaidSubmitting] = useState(false);

  // Filter orders by date and by search (batch number or order ID)
  const getFilteredOrders = () => {
    let list = orders;
    // Custom date range (e.g. Dec 1 to Feb 28) takes precedence when set
    if (dateFrom || dateTo) {
      const from = dateFrom ? new Date(dateFrom + 'T00:00:00') : null;
      const to = dateTo ? new Date(dateTo + 'T23:59:59.999') : null;
      list = list.filter((order) => {
        const orderDate = new Date(order.created_at);
        if (from && orderDate < from) return false;
        if (to && orderDate > to) return false;
        return true;
      });
    } else if (dateFilter !== 'all') {
      const now = new Date();
      const filterDate = new Date();
      switch (dateFilter) {
        case 'today':
          filterDate.setHours(0, 0, 0, 0);
          break;
        case 'week':
          filterDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          filterDate.setMonth(now.getMonth() - 1);
          break;
      }
      list = list.filter((order) => {
        const orderDate = new Date(order.created_at);
        return orderDate >= filterDate;
      });
    }
    const q = (orderSearch || '').trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.batch_number?.toLowerCase().includes(q) ||
          String(o.order_id).includes(q)
      );
    }
    return list;
  };

  const filteredOrders = getFilteredOrders();

  const isAdminOrSuperAdmin = role === 'admin' || role === 'super_admin';

  useEffect(() => {
    if (isAdminOrSuperAdmin) {
      axios
        .get(`${import.meta.env.VITE_ROUTE_API_URL}/admin/customers/payment-summary`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => {
          const list = (res.data?.customers || res.data || []) as { customer_id: number; customer_name: string }[];
          setCustomersList(list.map((c) => ({ customer_id: c.customer_id, customer_name: c.customer_name || `Customer ${c.customer_id}` })));
        })
        .catch(() => setCustomersList([]));
    }
  }, [token, isAdminOrSuperAdmin]);

  useEffect(() => {
    fetchData();
  }, [token, page, selectedCustomerId]);

  // Excel Export Functions
  const exportOrdersToExcel = () => {
    try {
      setExporting(true);
      const exportData = orders.map(order => ({
        'Order ID': order.order_id,
        'Batch Number': order.batch_number,
        'Product': order.product_name,
        'Volume (L)': order.total_volume.toFixed(2),
        'Total Amount (TZS)': order.transaction_amount > 0 ? order.transaction_amount.toFixed(2) : '0.00',
        'Paid (TZS)': order.total_paid.toFixed(2),
        'Balance (TZS)': order.remaining_amount.toFixed(2),
        'Payment Status': order.payment_status.toUpperCase(),
        'Payment %': `${order.payment_completion_percentage}%`,
        'Receipt Codes': order.receipt_codes || 'N/A',
        'Date': new Date(order.created_at).toLocaleDateString('en-GB')
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders');
      
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Orders_${new Date().toISOString().split('T')[0]}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      setError('Failed to export orders to Excel');
    } finally {
      setExporting(false);
    }
  };

  const exportPaymentsToExcel = () => {
    try {
      setExporting(true);
      const exportData = payments.map(payment => ({
        'Payment ID': payment.payment_id,
        'Order ID': payment.order_id,
        'Batch Number': payment.batch_number,
        'Payment Batch': payment.payment_batch_number || 'N/A',
        'Amount (TZS)': payment.is_batch_payment ? (payment.batch_total_amount || payment.amount).toFixed(2) : payment.amount.toFixed(2),
        'Payment Method': payment.payment_method,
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

  const fetchData = async () => {
    try {
      setLoading(true);

      // Admin/super_admin viewing a specific customer: fetch that customer's orders from orders API
      if (isAdminOrSuperAdmin && selectedCustomerId != null) {
        const ordersRes = await axios.get(
          `${import.meta.env.VITE_ROUTE_API_URL}/orders/customer/${selectedCustomerId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const rows = Array.isArray(ordersRes.data) ? ordersRes.data : [];
        // Dedupe by order_id (LEFT JOIN transactions can duplicate rows)
        const byOrderId = new Map<number, OrderPayment>();
        rows.forEach((row: any) => {
          const id = row.order_id;
          if (byOrderId.has(id)) return;
          byOrderId.set(id, {
            order_id: id,
            batch_number: row.batch_number,
            product_name: row.product_name,
            total_volume: parseFloat(row.truck_volume ?? row.volume ?? 0),
            expected_total: parseFloat(row.expected_total ?? 0),
            transaction_amount: parseFloat(row.transaction_amount ?? 0),
            total_paid: parseFloat(row.paid_amount ?? 0),
            remaining_amount: parseFloat(row.remaining_amount ?? 0),
            payment_status: row.payment_status || 'unpaid',
            payment_completion_percentage: parseFloat(row.payment_completion_percentage ?? 0),
            receipt_codes: null,
            created_at: row.order_date || row.created_at || new Date().toISOString(),
          });
        });
        setOrders(Array.from(byOrderId.values()));
        setPayments([]);
        setSummary({ total_paid: 0, total_remaining: 0, paid_orders: 0, partial_orders: 0, unpaid_orders: 0 });
        setAllTransactions([]);
        setLoading(false);
        return;
      }

      if (isAdminOrSuperAdmin && selectedCustomerId == null) {
        setOrders([]);
        setPayments([]);
        setSummary({ total_paid: 0, total_remaining: 0, paid_orders: 0, partial_orders: 0, unpaid_orders: 0 });
        setAllTransactions([]);
        setLoading(false);
        return;
      }

      // Fetch payment history with pagination (for display)
      const limit = 50;
      const offset = (page - 1) * limit;
      const paymentsResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/customer/payments?limit=${limit}&offset=${offset}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPayments(paymentsResponse.data.payments || []);
      if (paymentsResponse.data.pagination) {
        setPagination(paymentsResponse.data.pagination);
      }

      // Fetch ALL payments to calculate total paid (not just paginated ones)
      let allPayments: CustomerPayment[] = [];
      let hasMorePayments = true;
      let paymentOffset = 0;
      const paymentLimit = 1000;
      
      while (hasMorePayments) {
        const allPaymentsResponse = await axios.get(
          `${import.meta.env.VITE_ROUTE_API_URL}/customer/payments?limit=${paymentLimit}&offset=${paymentOffset}`, 
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const batch = allPaymentsResponse.data.payments || [];
        allPayments = [...allPayments, ...batch];
        
        hasMorePayments = allPaymentsResponse.data.pagination?.has_more || false;
        paymentOffset += paymentLimit;
        
        // Safety limit to prevent infinite loops
        if (paymentOffset > 10000) break;
      }

      // Fetch orders with payment status (customer portal)
      const ordersResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/customer/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const ordersData = ordersResponse.data.orders || [];
      setOrders(ordersData);

      // Fetch ALL transactions to calculate balance due (fuel received from PTS)
      // Use a large limit to get all transactions, or fetch in batches if needed
      let allTransactionsData: any[] = [];
      let hasMore = true;
      let transactionOffset = 0;
      const transactionLimit = 1000;
      
      while (hasMore) {
        const transactionsResponse = await axios.get(
          `${import.meta.env.VITE_ROUTE_API_URL}/customer/transactions?limit=${transactionLimit}&offset=${transactionOffset}`, 
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const batch = transactionsResponse.data.transactions || [];
        allTransactionsData = [...allTransactionsData, ...batch];
        
        hasMore = transactionsResponse.data.pagination?.has_more || false;
        transactionOffset += transactionLimit;
        
        // Safety limit to prevent infinite loops
        if (transactionOffset > 10000) break;
      }
      
      setAllTransactions(allTransactionsData);

      // Calculate summary
      // Total Transaction Amount = sum of ALL transaction amounts (fuel received from PTS)
      const totalTransactionAmount = allTransactionsData.reduce((sum: number, transaction: any) => sum + (parseFloat(transaction.amount?.toString()) || 0), 0);
      
      // Total Paid = sum of ALL payments from payments table (created via create payment page)
      // Calculate from allPayments array directly, not from orders
      // Need to deduplicate batch payments - only count each batch once
      const processedBatchKeys = new Set<string>();
      const totalPaid = allPayments.reduce((sum: number, payment: CustomerPayment) => {
        // For batch payments, only count once per batch
        if (payment.is_batch_payment && payment.payment_batch_number) {
          const batchKey = `${payment.payment_batch_number}-${payment.payment_date}-${payment.reference || 'no-ref'}`;
          if (processedBatchKeys.has(batchKey)) {
            return sum; // Already counted this batch
          }
          processedBatchKeys.add(batchKey);
          // Use batch_total_amount if available, otherwise use amount
          return sum + (parseFloat((payment.batch_total_amount || payment.amount).toString()) || 0);
        }
        // For single payments, count each one
        return sum + (parseFloat(payment.amount.toString()) || 0);
      }, 0);
      
      // Balance Due = Total Transaction Amount - Total Paid
      const balanceDue = totalTransactionAmount - totalPaid;
      
      // Calculate payment method summaries (cash, bank, mobile)
      const processedBatchKeysForMethods = new Set<string>();
      let cashTotal = 0;
      let bankTotal = 0;
      let mobileTotal = 0;
      
      allPayments.forEach((payment: CustomerPayment) => {
        let amountToAdd = 0;
        
        // For batch payments, only count once per batch
        if (payment.is_batch_payment && payment.payment_batch_number) {
          const batchKey = `${payment.payment_batch_number}-${payment.payment_date}-${payment.reference || 'no-ref'}`;
          if (processedBatchKeysForMethods.has(batchKey)) {
            return; // Already counted this batch
          }
          processedBatchKeysForMethods.add(batchKey);
          amountToAdd = parseFloat((payment.batch_total_amount || payment.amount).toString()) || 0;
        } else {
          amountToAdd = parseFloat(payment.amount.toString()) || 0;
        }
        
        // Categorize by payment method
        const method = (payment.payment_method || '').toLowerCase();
        if (method === 'cash') {
          cashTotal += amountToAdd;
        } else if (method === 'bank' || method === 'bank_transfer' || method.includes('bank') || method.includes('transfer')) {
          bankTotal += amountToAdd;
        } else if (method === 'mobile' || method === 'mobile_money' || method.includes('mobile') || method.includes('momo') || method.includes('mpesa') || method.includes('tigo') || method.includes('airtel')) {
          mobileTotal += amountToAdd;
        }
      });
      
      setPaymentMethodSummary({
        cash: cashTotal,
        bank: bankTotal,
        mobile: mobileTotal
      });
      
      console.log('💰 Balance Due Calculation:');
      console.log('  - Total Transaction Amount (from transactions):', totalTransactionAmount);
      console.log('  - Total Paid (from payments array):', totalPaid);
      console.log('  - Balance Due:', balanceDue);
      console.log('💰 Payment Method Summary:');
      console.log('  - Cash:', cashTotal);
      console.log('  - Bank:', bankTotal);
      console.log('  - Mobile:', mobileTotal);
      
      // Fully Paid Orders: Orders where total_paid >= transaction_amount (fuel received)
      // Only count orders that have payments from the payments table (create payment page)
      const fullyPaidOrders = ordersData.filter((order: OrderPayment) => {
        // Get transaction amount for this order from ALL transactions
        const orderTransactions = allTransactionsData.filter((t: any) => t.order_id === order.order_id);
        const orderFuelReceived = orderTransactions.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString()) || 0), 0);
        const paymentsPaid = parseFloat(order.total_paid?.toString()) || 0;
        // Order is fully paid if total_paid >= fuel received AND total_paid > 0
        return paymentsPaid >= orderFuelReceived && paymentsPaid > 0;
      }).length;
      
      const partialOrders = ordersData.filter((order: OrderPayment) => {
        const orderTransactions = allTransactionsData.filter((t: any) => t.order_id === order.order_id);
        const orderFuelReceived = orderTransactions.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString()) || 0), 0);
        const paymentsPaid = parseFloat(order.total_paid?.toString()) || 0;
        return paymentsPaid > 0 && paymentsPaid < orderFuelReceived;
      }).length;
      
      const unpaidOrders = ordersData.filter((order: OrderPayment) => {
        const orderTransactions = allTransactionsData.filter((t: any) => t.order_id === order.order_id);
        const orderFuelReceived = orderTransactions.reduce((sum: number, t: any) => sum + (parseFloat(t.amount?.toString()) || 0), 0);
        const paymentsPaid = order.total_paid || 0;
        return paymentsPaid === 0 && orderFuelReceived > 0;
      }).length;

      setSummary({
        total_paid: totalTransactionAmount, // Store transaction amount here (will be displayed as "Total Transaction Amount")
        total_remaining: balanceDue, // Balance due = Transaction Amount - Paid
        paid_orders: fullyPaidOrders, // Only orders with payments from create payment page
        partial_orders: partialOrders,
        unpaid_orders: unpaidOrders
      });

      setLoading(false);
    } catch (err) {
      setError('Failed to fetch payment data');
      setLoading(false);
    }
  };

  const handleCorrectPaid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderForEdit || !token) return;
    const amount = parseFloat(editPaidAmount);
    if (Number.isNaN(amount) || amount < 0) {
      setError('Please enter a valid paid amount (number ≥ 0).');
      return;
    }
    setEditPaidSubmitting(true);
    setError('');
    try {
      await axios.patch(
        `${import.meta.env.VITE_ROUTE_API_URL}/admin/orders/${orderForEdit.order_id}/correct-paid`,
        { paid_amount: amount },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setShowEditPaidModal(false);
      setOrderForEdit(null);
      setEditPaidAmount('');
      await fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update paid amount.');
    } finally {
      setEditPaidSubmitting(false);
    }
  };

  const handlePayWithProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!payProofFile) {
      setError('Please upload a PDF or image as payment proof.');
      return;
    }
    if (!payForm.invoice_number?.trim()) {
      setError('Invoice number is required when uploading payment proof.');
      return;
    }
    let amountToSend: number;
    if (isBulkPay && bulkOrders.length > 0) {
      amountToSend = bulkOrders.reduce((s, o) => s + Number(o.remaining_amount), 0);
    } else if (selectedOrder) {
      amountToSend = Number(selectedOrder.remaining_amount);
    } else return;

    if (amountToSend <= 0) {
      setError('No balance to pay for selected order(s).');
      return;
    }

    setPaySubmitting(true);
    setError('');
    try {
      const formData = new FormData();
      if (isBulkPay && bulkOrders.length > 0) {
        formData.append('order_ids', bulkOrders.map(o => o.order_id).join(','));
        formData.append('amount', String(amountToSend));
      } else if (selectedOrder) {
        formData.append('order_id', String(selectedOrder.order_id));
        formData.append('amount', String(amountToSend));
      }
      formData.append('payment_method', payForm.payment_method);
      formData.append('reference', payForm.reference);
      formData.append('notes', payForm.notes);
      formData.append('invoice_number', payForm.invoice_number?.trim() || '');
      if (payProofFile) formData.append('payment_proof', payProofFile);

      const url = isBulkPay && bulkOrders.length > 0
        ? `${import.meta.env.VITE_ROUTE_API_URL}/customer/pay-with-proof-bulk`
        : `${import.meta.env.VITE_ROUTE_API_URL}/customer/pay-with-proof`;
      await axios.post(url, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setShowPayModal(false);
      setSelectedOrder(null);
      setPayProofFile(null);
      setIsBulkPay(false);
      setBulkOrders([]);
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to submit payment');
    } finally {
      setPaySubmitting(false);
    }
  };

  const printOrderReceipt = (order: OrderPayment) => {
    const w = window.open('', '_blank');
    if (!w) return;
    const totalAmount = (order.transaction_amount || 0) > 0 ? order.transaction_amount : order.expected_total;
    const html = `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Receipt #${order.order_id}</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 400px; margin: 24px auto; padding: 16px; }
  h1 { font-size: 18px; margin: 0 0 8px 0; color: #059669; }
  .meta { font-size: 12px; color: #666; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 6px 0; border-bottom: 1px solid #eee; }
  th { color: #666; font-weight: 600; }
  .codes { font-family: monospace; font-size: 14px; margin-top: 12px; }
  @media print { body { margin: 0; } }
</style>
</head><body>
  <h1>Riyakh Logistics</h1>
  <div class="meta">Order receipt · ${new Date().toLocaleString('en-GB')}</div>
  <table>
    <tr><th>Order ID</th><td>#${order.order_id}</td></tr>
    <tr><th>Batch</th><td>${order.batch_number || '—'}</td></tr>
    <tr><th>Product</th><td>${order.product_name || '—'}</td></tr>
    <tr><th>Volume</th><td>${order.total_volume?.toFixed(2) ?? '—'} L</td></tr>
    <tr><th>Total amount</th><td>TZS ${(totalAmount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td></tr>
    <tr><th>Paid</th><td>TZS ${(order.total_paid ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td></tr>
    <tr><th>Balance</th><td>TZS ${(order.remaining_amount ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td></tr>
  </table>
  ${order.receipt_codes ? `<div class="codes"><strong>Receipt code(s):</strong><br>${order.receipt_codes.replace(/, /g, '<br>')}</div>` : ''}
  <script>window.onload = function() { window.print(); window.onafterprint = function() { window.close(); }; }</script>
</body></html>`;
    w.document.write(html);
    w.document.close();
  };

  const openPayAllModal = () => {
    const withBalance = filteredOrders.filter(o => Number(o.remaining_amount) > 0);
    if (withBalance.length === 0) {
      setError('No orders with balance to pay.');
      return;
    }
    const total = withBalance.reduce((s, o) => s + Number(o.remaining_amount), 0);
    setBulkOrders(withBalance);
    setPayForm(f => ({ ...f, amount: total, invoice_number: '' }));
    setPayProofFile(null);
    setSelectedOrder(null);
    setIsBulkPay(true);
    setShowPayModal(true);
    setError('');
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <span className="ml-2 text-gray-600">Loading payment data...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center mt-4">
        <h1 className="text-2xl font-bold text-gray-800">My Payments</h1>
        <div className="flex gap-2 flex-wrap">
          {activeTab === 'orders' && (
            <>
              <button
                onClick={openPayAllModal}
                disabled={filteredOrders.filter(o => Number(o.remaining_amount) > 0).length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Upload className="h-4 w-4" />
                Pay all & upload PDF/image
              </button>
              <button
                onClick={exportOrdersToExcel}
                disabled={exporting || orders.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="h-4 w-4" />
                {exporting ? 'Exporting...' : 'Export Orders'}
              </button>
            </>
          )}
          {activeTab === 'payments' && (
            <button
              onClick={exportPaymentsToExcel}
              disabled={exporting || payments.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="h-4 w-4" />
              {exporting ? 'Exporting...' : 'Export Payments'}
            </button>
          )}
        </div>
      </div>

      {/* Payment Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <DollarSign className="h-8 w-8 text-green-500" />
            <div className="ml-4">
              <div className="flex items-center gap-1">
                <p className="text-sm font-medium text-gray-500">Total Transaction Amount</p>
                <div className="group relative">
                  <Info className="h-4 w-4 text-gray-400 cursor-help" />
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-64 p-2 bg-gray-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    Total amount of fuel received from PTS (Point of Sale system). This is the actual amount you owe.
                  </div>
                </div>
              </div>
              <p className="text-2xl font-bold text-green-600">
                TZS {summary.total_paid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <CreditCard className="h-8 w-8 text-red-500" />
            <div className="ml-4">
              <div className="flex items-center gap-1">
                <p className="text-sm font-medium text-gray-500">Balance Due</p>
                <div className="group relative">
                  <Info className="h-4 w-4 text-gray-400 cursor-help" />
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-64 p-2 bg-gray-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                    Remaining amount to be paid. Calculated as: Total Transaction Amount - Total Paid.
                  </div>
                </div>
              </div>
              <p className="text-2xl font-bold text-red-600">
                TZS {summary.total_remaining.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <FileText className="h-8 w-8 text-green-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Fully Paid Orders</p>
              <p className="text-2xl font-bold text-gray-900">{summary.paid_orders}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <CreditCard className="h-8 w-8 text-yellow-500" />
            <div className="ml-4">
              <p className="text-sm font-medium text-gray-500">Pending Payment</p>
              <p className="text-2xl font-bold text-gray-900">
                {summary.partial_orders + summary.unpaid_orders}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Method Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg shadow p-6 border border-green-200">
          <div className="flex items-center">
            <Wallet className="h-8 w-8 text-green-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-green-700">Cash Payments</p>
              <p className="text-2xl font-bold text-green-700">
                TZS {paymentMethodSummary.cash.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg shadow p-6 border border-blue-200">
          <div className="flex items-center">
            <Building className="h-8 w-8 text-blue-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-blue-700">Bank Payments</p>
              <p className="text-2xl font-bold text-blue-700">
                TZS {paymentMethodSummary.bank.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg shadow p-6 border border-purple-200">
          <div className="flex items-center">
            <Smartphone className="h-8 w-8 text-purple-600" />
            <div className="ml-4">
              <p className="text-sm font-medium text-purple-700">Mobile Money</p>
              <p className="text-2xl font-bold text-purple-700">
                TZS {paymentMethodSummary.mobile.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex">
            <button
              onClick={() => setActiveTab('orders')}
              className={`py-4 px-6 text-sm font-medium border-b-2 ${
                activeTab === 'orders'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Orders & Payment Status
            </button>
            <button
              onClick={() => setActiveTab('payments')}
              className={`py-4 px-6 text-sm font-medium border-b-2 ${
                activeTab === 'payments'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Payment History
            </button>
          </nav>
        </div>

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <>
            {/* Orders Summary Cards */}
            <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-lg shadow p-4 border border-blue-200">
                  <p className="text-xs text-gray-500 mb-1">Total Orders</p>
                  <p className="text-2xl font-bold text-gray-900">{filteredOrders.length}</p>
                </div>
                <div className="bg-white rounded-lg shadow p-4 border border-green-200">
                  <p className="text-xs text-gray-500 mb-1">Total Volume</p>
                  <p className="text-2xl font-bold text-green-600">
                    {filteredOrders.reduce((sum, o) => sum + (o.total_volume || 0), 0).toFixed(2)} L
                  </p>
                </div>
                <div className="bg-white rounded-lg shadow p-4 border border-purple-200">
                  <p className="text-xs text-gray-500 mb-1">Total Amount</p>
                  <p className="text-2xl font-bold text-purple-600">
                    TZS {filteredOrders.reduce((sum, o) => sum + ((o.transaction_amount || 0) > 0 ? (o.transaction_amount || 0) : 0), 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-white rounded-lg shadow p-4 border border-red-200">
                  <p className="text-xs text-gray-500 mb-1">Outstanding Balance</p>
                  <p className="text-2xl font-bold text-red-600">
                    TZS {(() => {
                      const totalTransactionAmount = filteredOrders.reduce((sum, o) => sum + ((o.transaction_amount || 0) > 0 ? (o.transaction_amount || 0) : 0), 0);
                      const totalPaid = filteredOrders.reduce((sum, o) => sum + (o.total_paid || 0), 0);
                      return Math.max(0, totalTransactionAmount - totalPaid);
                    })().toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            </div>

            {/* Filter by Customer (admin/super_admin only) */}
            {isAdminOrSuperAdmin && (
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium text-gray-700">Filter by Customer:</span>
                  <select
                    value={selectedCustomerId ?? ''}
                    onChange={(e) => setSelectedCustomerId(e.target.value ? parseInt(e.target.value, 10) : null)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm min-w-[200px]"
                  >
                    <option value="">Select a customer</option>
                    {customersList.map((c) => (
                      <option key={c.customer_id} value={c.customer_id}>
                        {c.customer_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            {/* Search by batch or Order ID */}
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              <div className="flex flex-wrap items-center gap-3">
                <Search className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Search:</span>
                <input
                  type="text"
                  placeholder="Batch number or Order ID"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm w-48"
                />
                <span className="text-xs text-gray-500">(filters table below)</span>
              </div>
            </div>
            {/* Date Filter */}
            <div className="p-4 border-b border-gray-200 bg-gray-50 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Calendar className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Filter by Date:</span>
                <div className="flex flex-wrap gap-2">
                  {(['all', 'today', 'week', 'month'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => {
                        setDateFilter(filter);
                        setDateFrom('');
                        setDateTo('');
                      }}
                      className={`px-3 py-1 text-sm rounded-lg transition-colors ${
                        dateFilter === filter && !dateFrom && !dateTo
                          ? 'bg-blue-600 text-white'
                          : 'bg-white text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {filter === 'all' ? 'All Time' : filter === 'today' ? 'Today' : filter === 'week' ? 'This Week' : 'This Month'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-gray-200">
                <span className="text-sm font-medium text-gray-700">Custom range (e.g. Dec 1 – Feb 28):</span>
                <label className="flex items-center gap-1 text-sm">
                  <span className="text-gray-600">From</span>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => { setDateFrom(e.target.value); setDateFilter('all'); }}
                    className="rounded border border-gray-300 px-2 py-1 text-sm"
                  />
                </label>
                <label className="flex items-center gap-1 text-sm">
                  <span className="text-gray-600">To</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => { setDateTo(e.target.value); setDateFilter('all'); }}
                    className="rounded border border-gray-300 px-2 py-1 text-sm"
                  />
                </label>
                {(dateFrom || dateTo) && (
                  <button
                    type="button"
                    onClick={() => { setDateFrom(''); setDateTo(''); }}
                    className="text-sm text-blue-600 hover:underline"
                  >
                    Clear range
                  </button>
                )}
              </div>
            </div>
            {/* My Orders table - expanded card, 10 columns */}
            <div className="overflow-x-auto w-full max-w-[1600px] mx-auto">
              <table className="min-w-full divide-y divide-gray-200 table-fixed lg:table-auto">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                      Order ID
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">
                      Batch Number
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">
                      Product
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[70px]">
                      Volume
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">
                      <div className="flex items-center justify-end gap-1">
                        Total Amount
                        <div className="group relative">
                          <Info className="h-3 w-3 text-gray-400 cursor-help" />
                          <div className="absolute bottom-full right-0 mb-2 w-64 p-2 bg-gray-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                            Amount from PTS (fuel received). Shows 0 if order not yet printed.
                          </div>
                        </div>
                      </div>
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                      Paid
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                      Balance
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">
                      Receipt Code
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">
                      Date
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[90px]">
                      Status
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[140px]">
                      Upload payment proof
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-6 py-8 text-center text-gray-500">
                        No orders found {dateFilter !== 'all' && `for selected period`}
                      </td>
                    </tr>
                  ) : (
                    <>
                      {filteredOrders.map((order) => (
                        <tr key={order.order_id} className="hover:bg-gray-50">
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">
                              #{order.order_id}
                            </div>
                            <div className="flex gap-1 mt-2">
                              <button
                                onClick={() => {
                                  if (role === 'super_admin') {
                                    setError('');
                                    setOrderForEdit(order);
                                    setEditPaidAmount(String(order.total_paid ?? 0));
                                    setShowEditPaidModal(true);
                                  } else {
                                    window.open(`/orders/${order.order_id}`, '_blank');
                                  }
                                }}
                                className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                title={role === 'super_admin' ? 'View / Correct paid amount' : 'View Details'}
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              {order.receipt_codes && (
                                <button
                                  onClick={() => printOrderReceipt(order)}
                                  className="p-1 text-green-600 hover:bg-green-50 rounded"
                                  title="Print Receipt"
                                >
                                  <Printer className="h-4 w-4" />
                                </button>
                              )}
                              {(Number(order.remaining_amount) > 0) && (
                                <button
                                  onClick={() => {
                                    setSelectedOrder(order);
                                    setIsBulkPay(false);
                                    setBulkOrders([]);
                                    setPayForm({
                                      amount: order.remaining_amount,
                                      payment_method: 'cash',
                                      reference: '',
                                      notes: '',
                                      invoice_number: ''
                                    });
                                    setPayProofFile(null);
                                    setShowPayModal(true);
                                  }}
                                  className="p-1 text-purple-600 hover:bg-purple-50 rounded"
                                  title="Pay with proof (upload PDF or image)"
                                >
                                  <Plus className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {order.batch_number}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {order.product_name}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                            {order.total_volume.toFixed(2)} L
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                            TZS {((order.transaction_amount || 0) > 0 ? (order.transaction_amount || 0) : 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-right text-green-600 font-medium">
                            TZS {order.total_paid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-right text-red-600 font-medium">
                            TZS {order.remaining_amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {order.receipt_codes ? (
                              <div className="flex flex-col">
                                {order.receipt_codes.split(', ').map((code, idx) => (
                                  <span key={idx} className="font-mono text-xs">
                                    {code}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {order.created_at ? new Date(order.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-center">
                            <span className={`inline-flex items-center px-3 py-1 text-xs font-semibold rounded-full ${
                              order.payment_status === 'paid' ? 'bg-green-100 text-green-800 border border-green-300' :
                              order.payment_status === 'partial' ? 'bg-yellow-100 text-yellow-800 border border-yellow-300' :
                              'bg-red-100 text-red-800 border border-red-300'
                            }`}>
                              {order.payment_status === 'paid' ? (
                                <>
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  PAID
                                </>
                              ) : order.payment_status === 'partial' ? (
                                <>
                                  <Clock className="h-3 w-3 mr-1" />
                                  PARTIAL
                                </>
                              ) : (
                                <>
                                  <X className="h-3 w-3 mr-1" />
                                  UNPAID
                                </>
                              )}
                            </span>
                            <div className="mt-2">
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <div
                                  className={`h-2 rounded-full ${
                                    order.payment_completion_percentage === 100 ? 'bg-green-600' :
                                    order.payment_completion_percentage > 0 ? 'bg-yellow-500' :
                                    'bg-red-500'
                                  }`}
                                  style={{ width: `${Math.min(order.payment_completion_percentage, 100)}%` }}
                                ></div>
                              </div>
                              <div className="mt-1 text-xs text-gray-500">
                                {order.payment_completion_percentage.toFixed(1)}% paid
                              </div>
                            </div>
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-center">
                            {Number(order.remaining_amount) > 0 ? (
                              <button
                                onClick={() => {
                                  setSelectedOrder(order);
                                  setIsBulkPay(false);
                                  setBulkOrders([]);
                                  setPayForm({
                                    amount: order.remaining_amount,
                                    payment_method: 'cash',
                                    reference: '',
                                    notes: '',
                                    invoice_number: ''
                                  });
                                  setPayProofFile(null);
                                  setShowPayModal(true);
                                }}
                                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm"
                              >
                                <Upload className="h-4 w-4" />
                                Pay & upload PDF/image
                              </button>
                            ) : (
                              <span className="text-gray-400 text-sm">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      {/* Total Row */}
                      <tr className="bg-gray-50 font-bold">
                        <td colSpan={3} className="px-6 py-3 text-right text-sm text-gray-900">
                          Total ({filteredOrders.length} orders):
                        </td>
                        <td className="px-6 py-3 text-right text-sm text-gray-900">
                          {filteredOrders.reduce((sum, o) => sum + (o.total_volume || 0), 0).toFixed(2)} L
                        </td>
                        <td className="px-6 py-3 text-right text-sm text-gray-900">
                          TZS {filteredOrders.reduce((sum, o) => sum + ((o.transaction_amount || 0) > 0 ? (o.transaction_amount || 0) : 0), 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-3 text-right text-sm text-green-600">
                          TZS {filteredOrders.reduce((sum, o) => sum + (o.total_paid || 0), 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-3 text-right text-sm text-red-600 font-bold">
                          TZS {filteredOrders.reduce((sum, o) => sum + (o.remaining_amount || 0), 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td colSpan={4}></td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Payments Tab */}
        {activeTab === 'payments' && (
          <>
            {/* Advanced Search Section */}
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              <div className="flex items-center justify-between mb-3">
                <button
                  onClick={() => setShowSearch(!showSearch)}
                  className="flex items-center text-sm font-medium text-gray-700 hover:text-gray-900"
                >
                  <Search className="h-4 w-4 mr-2" />
                  {showSearch ? 'Hide' : 'Show'} Advanced Search
                </button>
                {(searchFilters.reference || searchFilters.batchNumber || searchFilters.paymentId) && (
                  <button
                    onClick={() => {
                      setSearchFilters({ reference: '', batchNumber: '', paymentId: '' });
                      setPage(1);
                    }}
                    className="flex items-center text-sm text-red-600 hover:text-red-800"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear Filters
                  </button>
                )}
              </div>
              
              {showSearch && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Reference
                    </label>
                    <input
                      type="text"
                      value={searchFilters.reference}
                      onChange={(e) => {
                        setSearchFilters({ ...searchFilters, reference: e.target.value });
                        setPage(1);
                      }}
                      placeholder="Search by reference..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Batch Number
                    </label>
                    <input
                      type="text"
                      value={searchFilters.batchNumber}
                      onChange={(e) => {
                        setSearchFilters({ ...searchFilters, batchNumber: e.target.value });
                        setPage(1);
                      }}
                      placeholder="Search by batch number..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Payment ID (Image Number)
                    </label>
                    <input
                      type="text"
                      value={searchFilters.paymentId}
                      onChange={(e) => {
                        setSearchFilters({ ...searchFilters, paymentId: e.target.value });
                        setPage(1);
                      }}
                      placeholder="Search by payment ID..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Payment History table - expanded card, 10 columns */}
            <div className="overflow-x-auto w-full max-w-[1600px] mx-auto">
              <table className="min-w-full divide-y divide-gray-200 table-fixed lg:table-auto">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                      Payment ID
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                      Order ID
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">
                      Batch Number
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                      Amount
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[80px]">
                      Method
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">
                      Reference
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[120px]">
                      Notes
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[100px]">
                      Date
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[70px]">
                      Created
                    </th>
                    <th className="px-2 lg:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[70px]">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {(() => {
                    // Filter payments based on search criteria
                    const filteredPayments = payments.filter((payment) => {
                      const matchesReference = !searchFilters.reference || 
                        (payment.reference && payment.reference.toLowerCase().includes(searchFilters.reference.toLowerCase()));
                      const matchesBatchNumber = !searchFilters.batchNumber || 
                        (payment.batch_number && payment.batch_number.toLowerCase().includes(searchFilters.batchNumber.toLowerCase())) ||
                        (payment.payment_batch_number && payment.payment_batch_number.toLowerCase().includes(searchFilters.batchNumber.toLowerCase()));
                      const matchesPaymentId = !searchFilters.paymentId || 
                        payment.payment_id.toString().includes(searchFilters.paymentId);
                      
                      return matchesReference && matchesBatchNumber && matchesPaymentId;
                    });
                    
                    if (filteredPayments.length === 0) {
                      return (
                    <tr>
                      <td colSpan={10} className="px-6 py-8 text-center text-gray-500">
                            {(searchFilters.reference || searchFilters.batchNumber || searchFilters.paymentId) 
                              ? 'No payments found matching your search criteria'
                              : 'No payment history found'}
                      </td>
                    </tr>
                      );
                    }
                    
                    // Group payments by batch (same payment_batch_number, payment_date, and reference)
                        const groupedPayments = new Map<string, CustomerPayment[]>();
                        const processedPaymentIds = new Set<number>();
                        
                        filteredPayments.forEach((payment) => {
                          // Skip if already processed as part of a batch
                          if (processedPaymentIds.has(payment.payment_id)) {
                            return;
                          }

                          // Check if this payment is part of a batch (has order_ids_in_batch with more than 1 order)
                          if (payment.is_batch_payment && payment.order_ids_in_batch && payment.order_ids_in_batch.length > 1) {
                            // This is a batch payment - find all payments in this batch
                            // Group by payment_batch_number, payment_date, and reference
                            const batchKey = `${payment.payment_batch_number || payment.batch_number}-${payment.payment_date}-${payment.reference || 'no-ref'}`;
                            
                            // Find all payments that match this batch (from filtered payments)
                            const batchPayments = filteredPayments.filter(p => 
                              !processedPaymentIds.has(p.payment_id) &&
                              p.payment_batch_number === payment.payment_batch_number &&
                              p.payment_date === payment.payment_date &&
                              (p.reference || 'no-ref') === (payment.reference || 'no-ref')
                            );
                            
                            if (batchPayments.length > 1) {
                              // Mark all as processed
                              batchPayments.forEach(p => processedPaymentIds.add(p.payment_id));
                              groupedPayments.set(batchKey, batchPayments);
                            } else {
                              // Single payment - add as its own group
                              processedPaymentIds.add(payment.payment_id);
                              groupedPayments.set(`single-${payment.payment_id}`, [payment]);
                            }
                          } else {
                            // Single payment - add as its own group
                            processedPaymentIds.add(payment.payment_id);
                            groupedPayments.set(`single-${payment.payment_id}`, [payment]);
                          }
                        });

                    const paymentRows = Array.from(groupedPayments.values()).map((paymentGroup) => {
                      const payment = paymentGroup[0];
                      const isBatch = payment.is_batch_payment && paymentGroup.length > 1;
                      const batchKey = isBatch ? `${payment.payment_batch_number}-${payment.payment_date}-${payment.reference || 'no-ref'}` : `single-${payment.payment_id}`;
                      const isExpanded = expandedBatches.has(batchKey);
                      const totalAmount = isBatch ? (payment.batch_total_amount || paymentGroup.reduce((sum, p) => sum + p.amount, 0)) : payment.amount;

                      return (
                        <React.Fragment key={batchKey}>
                          <tr className={`hover:bg-gray-50 ${isBatch ? 'bg-blue-50' : ''}`}>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {isBatch ? (
                                <div className="flex items-center">
                                  <Package className="w-4 h-4 mr-2 text-blue-600" />
                                  <span className="font-semibold">Batch</span>
                                </div>
                              ) : (
                                `#${payment.payment_id}`
                              )}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {isBatch ? (
                                <div className="text-sm font-medium text-gray-900">
                                  {payment.orders_in_batch_count || paymentGroup.length} Orders
                                </div>
                              ) : (
                                `#${payment.order_id}`
                              )}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {payment.payment_batch_number || payment.batch_number || '—'}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-right text-green-600 font-medium">
                              <div className="font-bold">
                                TZS {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </div>
                              {isBatch && (
                                <div className="text-xs text-gray-500 mt-1">
                                  ({paymentGroup.length} payments)
                                </div>
                              )}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                            <span className="px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">
                              {payment.payment_method}
                            </span>
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {payment.reference || '—'}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {payment.notes || '—'}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {new Date(payment.payment_date).toLocaleDateString('en-GB')}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {payment.created_at ? new Date(payment.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                          </td>
                          <td className="px-2 lg:px-6 py-4 whitespace-nowrap">
                            {isBatch ? (
                              isExpanded ? (
                                <button
                                  onClick={() => {
                                    const newExpanded = new Set(expandedBatches);
                                    newExpanded.delete(batchKey);
                                    setExpandedBatches(newExpanded);
                                  }}
                                  className="text-xs text-blue-600 hover:text-blue-800 flex items-center"
                                >
                                  <ChevronUp className="w-3 h-3 mr-1" />
                                  Hide
                                </button>
                              ) : (
                                <button
                                  onClick={() => {
                                    const newExpanded = new Set(expandedBatches);
                                    newExpanded.add(batchKey);
                                    setExpandedBatches(newExpanded);
                                  }}
                                  className="text-xs text-blue-600 hover:text-blue-800 flex items-center"
                                >
                                  <ChevronDown className="w-3 h-3 mr-1" />
                                  Show {paymentGroup.length}
                                </button>
                              )
                            ) : (
                              <button
                                onClick={() => window.open(`/admin/payments/view/${payment.payment_id}`, '_blank')}
                                className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                title="View"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                          </tr>
                          {/* Expanded batch payment details */}
                          {isBatch && isExpanded && paymentGroup.map((p) => (
                            <tr key={p.payment_id} className="bg-blue-25 hover:bg-blue-50">
                              <td className="px-2 lg:px-6 py-2 text-sm text-gray-600 pl-12">#{p.payment_id}</td>
                              <td className="px-2 lg:px-6 py-2 text-sm text-gray-600">#{p.order_id}</td>
                              <td className="px-2 lg:px-6 py-2 text-sm text-gray-600">{p.batch_number || '—'}</td>
                              <td className="px-2 lg:px-6 py-2 text-sm text-right text-gray-600">
                                TZS {p.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                              </td>
                              <td className="px-2 lg:px-6 py-2 text-sm text-gray-600">{p.payment_method}</td>
                              <td className="px-2 lg:px-6 py-2 text-sm text-gray-600">{p.reference || '—'}</td>
                              <td className="px-2 lg:px-6 py-2 text-sm text-gray-600">{p.notes || '—'}</td>
                              <td className="px-2 lg:px-6 py-2 text-sm text-gray-600">{new Date(p.payment_date).toLocaleDateString('en-GB')}</td>
                              <td className="px-2 lg:px-6 py-2 text-sm text-gray-600">
                                {p.created_at ? new Date(p.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                              </td>
                              <td className="px-2 lg:px-6 py-2">
                                <button
                                  onClick={() => window.open(`/admin/payments/view/${p.payment_id}`, '_blank')}
                                  className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                                  title="View"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    });
                    
                    // Calculate total from filtered payments
                    const filteredPaymentsForTotal = payments.filter((payment) => {
                      const matchesReference = !searchFilters.reference || 
                        (payment.reference && payment.reference.toLowerCase().includes(searchFilters.reference.toLowerCase()));
                      const matchesBatchNumber = !searchFilters.batchNumber || 
                        (payment.batch_number && payment.batch_number.toLowerCase().includes(searchFilters.batchNumber.toLowerCase())) ||
                        (payment.payment_batch_number && payment.payment_batch_number.toLowerCase().includes(searchFilters.batchNumber.toLowerCase()));
                      const matchesPaymentId = !searchFilters.paymentId || 
                        payment.payment_id.toString().includes(searchFilters.paymentId);
                      
                      return matchesReference && matchesBatchNumber && matchesPaymentId;
                    });
                    const totalAmount = filteredPaymentsForTotal.reduce((sum, p) => sum + p.amount, 0);
                    
                    return (
                      <>
                        {paymentRows}
                      {/* Total Row */}
                      <tr className="bg-gray-50 font-bold">
                        <td colSpan={3} className="px-6 py-3 text-right text-sm text-gray-900">
                          Total:
                        </td>
                        <td className="px-6 py-3 text-right text-sm text-green-600">
                            TZS {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td colSpan={6}></td>
                      </tr>
                    </>
                    );
                  })()}
                </tbody>
              </table>
            </div>
            
            {/* Pagination Controls */}
            {pagination.total > pagination.limit && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200">
                <div className="text-sm text-gray-700">
                  Showing <span className="font-medium">{(page - 1) * pagination.limit + 1}</span> to{' '}
                  <span className="font-medium">{Math.min(page * pagination.limit, pagination.total)}</span> of{' '}
                  <span className="font-medium">{pagination.total}</span> payments
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className={`px-3 py-1 text-sm font-medium rounded-md ${
                      page === 1
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setPage(p => p + 1)}
                    disabled={!pagination.has_more}
                    className={`px-3 py-1 text-sm font-medium rounded-md ${
                      !pagination.has_more
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Pay with proof modal - single order or pay all */}
      {showPayModal && (selectedOrder || (isBulkPay && bulkOrders.length > 0)) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-lg font-semibold text-gray-900">
                {isBulkPay ? 'Pay all orders with proof' : 'Pay with proof'}
              </h2>
              <button onClick={() => { setShowPayModal(false); setSelectedOrder(null); setPayProofFile(null); setIsBulkPay(false); setBulkOrders([]); }} className="p-1 hover:bg-gray-100 rounded">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handlePayWithProof} className="p-4 space-y-4">
              {(isBulkPay && bulkOrders.length > 0) || selectedOrder ? (
                <p className="text-sm text-gray-600">
                  {isBulkPay && bulkOrders.length > 0
                    ? `Upload payment proof for ${bulkOrders.length} order(s). Admin will verify and confirm the amount.`
                    : 'Upload payment proof for this order. Admin will verify and confirm the amount.'}
                </p>
              ) : null}
              {error && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</div>}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Upload payment proof (PDF or image only) <span className="text-red-500">*</span></label>
                <input
                  type="file"
                  accept=".pdf,image/jpeg,image/png,image/gif,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0] || null;
                    setPayProofFile(file);
                    if (!file || !token) return;
                    setExtractingInvoice(true);
                    setPayForm(f => ({ ...f, invoice_number: '' }));
                    try {
                      const formData = new FormData();
                      formData.append('payment_proof', file);
                      const { data } = await axios.post(
                        `${import.meta.env.VITE_ROUTE_API_URL}/customer/extract-invoice-from-proof`,
                        formData,
                        { headers: { Authorization: `Bearer ${token}` } }
                      );
                      if (data.invoice_number) {
                        setPayForm(f => ({ ...f, invoice_number: String(data.invoice_number).trim() }));
                      }
                    } catch (_) {
                      // Extraction failed; user can type manually
                    } finally {
                      setExtractingInvoice(false);
                    }
                  }}
                  className="w-full text-sm text-gray-600 file:mr-2 file:py-2 file:px-4 file:rounded file:border-0 file:bg-emerald-50 file:text-emerald-700"
                  required
                />
                <p className="mt-1 text-xs text-gray-500">PDF or image (JPEG, PNG, GIF, WebP). Max 10MB. Invoice number is read from the document below.</p>
                {payProofFile && <p className="mt-1 text-xs text-emerald-600 font-medium">{payProofFile.name}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Invoice number <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={payForm.invoice_number}
                  onChange={(e) => setPayForm(f => ({ ...f, invoice_number: e.target.value }))}
                  placeholder={extractingInvoice ? 'Reading from document...' : 'Auto-filled from proof above, or enter manually'}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  required
                  disabled={extractingInvoice}
                />
                <p className="mt-1 text-xs text-gray-500">
                  {extractingInvoice ? 'Extracting invoice number from your file...' : 'Required. Same invoice number cannot be used twice.'}
                </p>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowPayModal(false); setSelectedOrder(null); setIsBulkPay(false); setBulkOrders([]); }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting}
                  className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {paySubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {paySubmitting ? 'Submitting...' : 'Submit payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit paid amount modal (super_admin only) */}
      {showEditPaidModal && orderForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-lg font-semibold text-gray-900">Correct paid amount</h2>
              <button
                onClick={() => { setShowEditPaidModal(false); setOrderForEdit(null); setEditPaidAmount(''); }}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCorrectPaid} className="p-4 space-y-4">
              <p className="text-sm text-gray-600">
                Order #{orderForEdit.order_id} · {orderForEdit.batch_number}. Set the correct total paid amount (e.g. if 50,000 was recorded but should be 30,000, enter 30000).
              </p>
              {error && <div className="text-sm text-red-600 bg-red-50 p-2 rounded">{error}</div>}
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
                />
                <p className="mt-1 text-xs text-gray-500">Current paid: TZS {orderForEdit.total_paid.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowEditPaidModal(false); setOrderForEdit(null); setEditPaidAmount(''); }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editPaidSubmitting}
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

export default CustomerPayments;
