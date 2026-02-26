import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { ArrowLeft, Download, FileSpreadsheet, Loader2, DollarSign, CreditCard, Wallet, Truck, AlertTriangle, Info, CheckCircle, Clock, XCircle } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { Tooltip } from '../../components/Tooltip';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface CustomerOrder {
  order_id: number;
  order_date: string;
  truck_plate: string;
  batch_number: string;
  volume: number;
  price: number;
  amount: number;
  payment_amount: number;
  balance: number;
  product_name: string;
  order_status: string;
  discount_rate: number;
  // New payment tracking fields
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
}

interface Customer {
  customer_id: number;
  customer_name: string;
  customer_tin: string;
  location: string;
  discount_rate: number;
  status: string;
}

const CustomerDetails: React.FC = () => {
  const { customerId } = useParams<{ customerId: string }>();
  const navigate = useNavigate();
  const token = useSelector((state: RootState) => state.auth.token);
  
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchCustomerDetails();
  }, [customerId]);

  // Auto-refresh when page gains focus (after returning from payment page)
  useEffect(() => {
    const handleFocus = () => {
      fetchCustomerDetails();
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  const fetchCustomerDetails = async () => {
    try {
      setLoading(true);
      setError('');

      // Fetch customer info
      const customerResponse = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/customers/${customerId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setCustomer(customerResponse.data);

      // Fetch customer orders with transaction details
      const ordersResponse = await axios.get(
        `${import.meta.env.VITE_ROUTE_API_URL}/orders/customer/${customerId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Process orders to calculate amounts and balances
      const processedOrders = ordersResponse.data.map((order: any) => {
        const volume = parseFloat(order.truck_volume) || 0;
        const price = parseFloat(order.product_price) || 0;
        const discountRate = parseFloat(order.discount_rate) || 0;
        
        // Calculate amount before discount
        const grossAmount = volume * price;
        
        // Calculate discount amount
        const discountAmount = (grossAmount * discountRate) / 100;
        
        // Calculate net amount after discount
        const amount = grossAmount - discountAmount;
        
        // Payment amount from the orders table (paid_amount field)
        const paymentAmount = parseFloat(order.paid_amount) || parseFloat(order.amount_paid) || 0;
        
        // Calculate balance
        const balance = amount - paymentAmount;

        // Transaction assessment (fuel value received)
        const transactionAmount = parseFloat(order.transaction_amount) || 0;
        const transactionVolume = parseFloat(order.transaction_volume) || 0;

        // Payment method breakdown (from orders table; includes adjustments from correct-paid)
        const cashPayment = parseFloat(order.cash_payment) || 0;
        const bankPayment = parseFloat(order.bank_payment) || 0;
        const mobilePayment = parseFloat(order.mobile_payment) || 0;
        const otherPayment = parseFloat(order.other_payment) || 0;

        return {
          order_id: order.order_id,
          order_date: order.order_date,
          truck_plate: order.truck_plate,
          batch_number: order.batch_number,
          volume: volume,
          price: price,
          amount: amount,
          payment_amount: paymentAmount,
          balance: balance,
          product_name: order.product_name,
          order_status: order.order_status,
          discount_rate: discountRate,
          // New fields
          expected_total: parseFloat(order.expected_total) || amount,
          paid_amount: paymentAmount,
          remaining_amount: parseFloat(order.remaining_amount) || balance,
          payment_status: order.payment_status || 'unpaid',
          transaction_amount: transactionAmount,
          transaction_volume: transactionVolume,
          cash_payment: cashPayment,
          bank_payment: bankPayment,
          mobile_payment: mobilePayment,
          other_payment: otherPayment
        };
      });

      setOrders(processedOrders);
    } catch (err: any) {
      console.error('Error fetching customer details:', err);
      setError(err.response?.data?.message || 'Failed to fetch customer details');
    } finally {
      setLoading(false);
    }
  };

  const handleExportToExcel = () => {
    try {
      setExporting(true);
      const fmt = (n: number) => (typeof n === 'number' && !Number.isNaN(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : String(n ?? ''));

      const exportData = orders.map((order) => {
        const grossAmount = order.volume * order.price;
        const discountAmount = (grossAmount * order.discount_rate) / 100;

        const orderDateTime = new Date(order.order_date);
        const formattedDateTime = orderDateTime.toLocaleString('en-GB', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        });

        return {
          'DateTime': formattedDateTime,
          'Customer Name': customer?.customer_name || '',
          'Date': new Date(order.order_date).toLocaleDateString('en-GB'),
          'Batch': (order.batch_number || '').replace(/^Riyakh-/i, 'Nambis-'),
          'Truck': order.truck_plate,
          'Product': order.product_name,
          'Volume (L)': typeof order.volume === 'number' ? order.volume.toFixed(2) : order.volume,
          'Rate': fmt(order.price),
          'Amount': fmt(grossAmount),
          'Discount': fmt(discountAmount),
          'Credit': fmt(order.amount),
          'Cash': fmt(order.cash_payment),
          'Bank': fmt(order.bank_payment),
          'Mobile': fmt(order.mobile_payment),
          'Total Paid': fmt(order.payment_amount),
          'Balance': fmt(order.balance),
          'Fuel Received': fmt(order.transaction_amount),
          'Status': order.payment_status
        };
      });

      const totalQuantity = orders.reduce((sum, order) => sum + order.volume, 0);
      const totalGrossAmount = orders.reduce((sum, order) => sum + (order.volume * order.price), 0);
      const totalDiscount = orders.reduce((sum, order) => sum + ((order.volume * order.price * order.discount_rate) / 100), 0);
      const totalCredit = orders.reduce((sum, order) => sum + order.amount, 0);
      const totalCash = orders.reduce((sum, order) => sum + order.cash_payment, 0);
      const totalBank = orders.reduce((sum, order) => sum + order.bank_payment, 0);
      const totalMobile = orders.reduce((sum, order) => sum + order.mobile_payment, 0);
      const totalPayment = orders.reduce((sum, order) => sum + order.paid_amount, 0);
      const totalFuelReceived = orders.reduce((sum, order) => sum + order.transaction_amount, 0);
      const totalBalance = totalPayment - totalFuelReceived;

      exportData.push({
        'DateTime': '',
        'Customer Name': '',
        'Date': 'TOTAL',
        'Batch': '',
        'Truck': '',
        'Product': '',
        'Volume (L)': totalQuantity.toFixed(2),
        'Rate': '',
        'Amount': fmt(totalGrossAmount),
        'Discount': fmt(totalDiscount),
        'Credit': fmt(totalCredit),
        'Cash': fmt(totalCash),
        'Bank': fmt(totalBank),
        'Mobile': fmt(totalMobile),
        'Total Paid': fmt(totalPayment),
        'Balance': fmt(totalBalance),
        'Fuel Received': fmt(totalFuelReceived),
        'Status': ''
      } as any);

      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(exportData);

      // Set column widths
      const columnWidths = [
        { wch: 20 }, // DateTime
        { wch: 30 }, // Customer Name
        { wch: 12 }, // Date
        { wch: 15 }, // Batch
        { wch: 12 }, // Truck
        { wch: 15 }, // Product
        { wch: 12 }, // Volume (L)
        { wch: 12 }, // Rate
        { wch: 14 }, // Amount
        { wch: 10 }, // Discount
        { wch: 14 }, // Credit
        { wch: 12 }, // Cash
        { wch: 12 }, // Bank
        { wch: 12 }, // Mobile
        { wch: 12 }, // Total Paid
        { wch: 12 }, // Balance
        { wch: 15 }, // Fuel Received
        { wch: 10 }, // Status
      ];
      worksheet['!cols'] = columnWidths;

      XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders');

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      
      const fileName = `${customer?.customer_name || 'Customer'}_assessment_${new Date().toISOString().split('T')[0]}.xlsx`;
      saveAs(data, fileName);
    } catch (err) {
      setError('Failed to export to Excel');
      console.error('Export error:', err);
    } finally {
      setExporting(false);
    }
  };

  const handleExportToPDF = () => {
    try {
      setExporting(true);
      
      const doc = new jsPDF('landscape');
      const pageWidth = doc.internal.pageSize.getWidth();
      
      // Company Header
      doc.setFillColor(251, 146, 60); // Nambis orange
      doc.rect(0, 0, pageWidth, 25, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont('helvetica', 'bold');
      doc.text('Nambis', 20, 15);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.text('Customer Assessment Report', 20, 22);
      
      // Customer Info Section
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('CUSTOMER INVOICE STATEMENT', pageWidth - 20, 15, { align: 'right' });
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Date: ${new Date().toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' })}`, pageWidth - 20, 22, { align: 'right' });
      
      // Customer Details Box
      doc.setDrawColor(200, 200, 200);
      doc.rect(14, 35, 100, 35);
      doc.setFont('helvetica', 'bold');
      doc.text('BILL TO:', 18, 43);
      doc.setFont('helvetica', 'normal');
      doc.text(customer?.customer_name || 'N/A', 18, 50);
      doc.text(`TIN: ${customer?.customer_tin || 'N/A'}`, 18, 56);
      doc.text(`Location: ${customer?.location || 'N/A'}`, 18, 62);

      // Assessment Summary Box
      doc.setDrawColor(200, 200, 200);
      doc.rect(pageWidth - 170, 35, 160, 35);
      doc.setFont('helvetica', 'bold');
      doc.text('PAYMENT ASSESSMENT', pageWidth - 165, 43);
      doc.setFont('helvetica', 'normal');
      const totalFuelReceived = orders.reduce((sum, o) => sum + o.transaction_amount, 0);
      const totalPaid = orders.reduce((sum, o) => sum + o.paid_amount, 0);
      const assessment = totalPaid - totalFuelReceived;
      doc.text(`Fuel Received: TZS ${totalFuelReceived.toLocaleString('en-US')}`, pageWidth - 165, 50);
      doc.text(`Total Paid: TZS ${totalPaid.toLocaleString('en-US')}`, pageWidth - 165, 56);
      doc.setFont('helvetica', 'bold');
      doc.text(`Assessment: TZS ${assessment.toLocaleString('en-US')}`, pageWidth - 165, 62);

      // Prepare table data (show batch as Riyakh Logistics branding; old Nambis-xxx displayed as Riyakh-xxx)
      const tableData = orders.map((order) => {
        const grossAmount = order.volume * order.price;
        const discountAmount = (grossAmount * order.discount_rate) / 100;
        const batchDisplay = (order.batch_number || '').replace(/^Nambis-/i, 'Riyakh-');
        return [
          new Date(order.order_date).toLocaleDateString('en-GB'),
          batchDisplay,
          order.truck_plate,
          order.product_name,
          `${order.volume.toFixed(2)} L`,
          `TZS ${order.price.toFixed(2)}`,
          `TZS ${grossAmount.toFixed(2)}`,
          `${order.discount_rate}%`,
          `TZS ${order.amount.toFixed(2)}`,
          `TZS ${order.cash_payment.toFixed(2)}`,
          `TZS ${order.bank_payment.toFixed(2)}`,
          `TZS ${order.mobile_payment.toFixed(2)}`,
          `TZS ${order.paid_amount.toFixed(2)}`,
          `TZS ${order.balance.toFixed(2)}`,
          `TZS ${order.transaction_amount.toFixed(2)}`
        ];
      });

      // Add totals row
      const pdfTotalQuantity = orders.reduce((sum, order) => sum + order.volume, 0);
      const pdfTotalGrossAmount = orders.reduce((sum, order) => sum + (order.volume * order.price), 0);
      const pdfTotalDiscount = orders.reduce((sum, order) => sum + ((order.volume * order.price * order.discount_rate) / 100), 0);
      const pdfTotalCredit = orders.reduce((sum, order) => sum + order.amount, 0);
      const pdfTotalCash = orders.reduce((sum, order) => sum + order.cash_payment, 0);
      const pdfTotalBank = orders.reduce((sum, order) => sum + order.bank_payment, 0);
      const pdfTotalMobile = orders.reduce((sum, order) => sum + order.mobile_payment, 0);
      const pdfTotalPayment = orders.reduce((sum, order) => sum + order.paid_amount, 0);
      const pdfTotalFuel = orders.reduce((sum, order) => sum + order.transaction_amount, 0);
      const pdfTotalBalance = pdfTotalPayment - pdfTotalFuel; // Balance based on fuel received

      tableData.push([
        'TOTAL',
        '',
        '',
        '',
        `${pdfTotalQuantity.toFixed(2)} L`,
        '',
        `TZS ${pdfTotalGrossAmount.toFixed(2)}`,
        '',
        `TZS ${pdfTotalCredit.toFixed(2)}`,
        `TZS ${pdfTotalCash.toFixed(2)}`,
        `TZS ${pdfTotalBank.toFixed(2)}`,
        `TZS ${pdfTotalMobile.toFixed(2)}`,
        `TZS ${pdfTotalPayment.toFixed(2)}`,
        `TZS ${pdfTotalBalance.toFixed(2)}`,
        `TZS ${pdfTotalFuel.toFixed(2)}`
      ]);

      // Add table
      autoTable(doc, {
        head: [['Date', 'Batch', 'Truck', 'Product', 'Qty', 'Rate', 'Amt', 'Disc%', 'Credit', 'Cash', 'Bank', 'Mobile', 'Paid', 'Balance', 'Fuel Rec']],
        body: tableData,
        startY: 80,
        styles: { 
          fontSize: 7,
          cellPadding: 1.5,
          halign: 'center',
          valign: 'middle'
        },
        headStyles: { 
          fillColor: [41, 128, 185], 
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7
        },
        footStyles: { 
          fillColor: [245, 245, 245], 
          fontStyle: 'bold',
          fontSize: 7,
          textColor: [0, 0, 0]
        },
        alternateRowStyles: { fillColor: [248, 249, 250] }
      });

      const fileName = `${customer?.customer_name?.replace(/\s+/g, '_') || 'Customer'}_Assessment_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(fileName);
    } catch (err) {
      setError('Failed to export to PDF');
      console.error('PDF export error:', err);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <span className="ml-2 text-gray-600">Loading customer details...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
        <button
          onClick={() => navigate('/dashboard/customers')}
          className="mt-4 inline-flex items-center px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Customers
        </button>
      </div>
    );
  }

  const totalLitres = orders.reduce((sum, order) => sum + order.volume, 0);
  const totalAmount = orders.reduce((sum, order) => sum + order.amount, 0);
  const totalPayment = orders.reduce((sum, order) => sum + order.paid_amount, 0);
  const totalFuelReceived = orders.reduce((sum, order) => sum + order.transaction_amount, 0);
  // Balance Due should be based on Total Paid - Fuel Received
  // Negative = you owe money (paid less than fuel received)
  // Positive = you overpaid (paid more than fuel received)
  const totalBalance = totalPayment - totalFuelReceived;
  const totalCash = orders.reduce((sum, order) => sum + (order.cash_payment || 0), 0);
  const totalBank = orders.reduce((sum, order) => sum + (order.bank_payment || 0), 0);
  const totalMobile = orders.reduce((sum, order) => sum + (order.mobile_payment || 0), 0);
  const totalOther = orders.reduce((sum, order) => sum + (order.other_payment ?? 0), 0);
  const otherDisplay = totalOther > 0 ? totalOther : Math.max(0, totalPayment - totalCash - totalBank - totalMobile);
  
  // Assessment = Paid - Fuel (same as Balance Due). Balance Due is based on Fuel Received, not Total Amount.
  const assessment = totalBalance;

  return (
    <div className="p-4 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/dashboard/customers')}
            className="inline-flex items-center px-3 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mt-4">{customer?.customer_name}</h1>
            <p className="text-sm text-gray-600">TIN: {customer?.customer_tin} | Location: {customer?.location}</p>
          </div>
        </div>
        
        <div className="flex space-x-2">
          <button
            onClick={handleExportToExcel}
            disabled={exporting || orders.length === 0}
            className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Export Excel
          </button>
          <button
            onClick={handleExportToPDF}
            disabled={exporting || orders.length === 0}
            className="inline-flex items-center px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="h-4 w-4 mr-2" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Assessment Summary — Total Paid = Cash + Bank + Mobile + Other; Balance Due = Total Paid − Fuel Received */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg shadow p-6 text-white">
        <h2 className="text-lg font-semibold mb-4 flex items-center">
          <AlertTriangle className="h-5 w-5 mr-2" />
          Customer Assessment Summary
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="bg-white/10 rounded-lg p-4">
            <div className="flex items-center gap-1">
              <p className="text-sm text-blue-100 flex items-center">
                <Truck className="h-4 w-4 mr-1" /> Total Fuel Received
              </p>
              <div className="group relative">
                <Info className="h-3 w-3 text-blue-200 cursor-help" />
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-64 p-2 bg-gray-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  Total amount of fuel actually received from PTS. Balance Due = Total Paid − this amount.
                </div>
              </div>
            </div>
            <p className="text-2xl font-bold">TZS {totalFuelReceived.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="bg-white/10 rounded-lg p-4">
            <p className="text-sm text-blue-100 flex items-center">
              <Wallet className="h-4 w-4 mr-1" /> Cash Paid
            </p>
            <p className="text-2xl font-bold text-green-300">TZS {totalCash.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="bg-white/10 rounded-lg p-4">
            <p className="text-sm text-blue-100 flex items-center">
              <CreditCard className="h-4 w-4 mr-1" /> Bank Paid
            </p>
            <p className="text-2xl font-bold text-blue-300">TZS {totalBank.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="bg-white/10 rounded-lg p-4">
            <p className="text-sm text-blue-100 flex items-center">
              <DollarSign className="h-4 w-4 mr-1" /> Mobile Paid
            </p>
            <p className="text-2xl font-bold text-purple-300">TZS {totalMobile.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="bg-white/10 rounded-lg p-4">
            <p className="text-sm text-blue-100 flex items-center">
              <CreditCard className="h-4 w-4 mr-1" /> Other (Card/Cheque)
            </p>
            <p className="text-2xl font-bold text-amber-200">TZS {otherDisplay.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          </div>
          <div className={`rounded-lg p-4 ${assessment < 0 ? 'bg-red-500' : 'bg-green-500'}`}>
            <div className="flex items-center gap-1">
              <p className="text-sm text-white/80">Assessment (Paid − Fuel)</p>
              <div className="group relative">
                <Info className="h-3 w-3 text-white/80 cursor-help" />
                <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-64 p-2 bg-gray-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                  Balance Due = Total Paid − Fuel Received. Negative = customer owes; positive = overpaid.
                </div>
              </div>
            </div>
            <p className="text-2xl font-bold">{assessment < 0 ? '' : '+'}TZS {Math.abs(assessment).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-600">Total Orders</p>
          <p className="text-2xl font-bold text-gray-900">{orders.length}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-600">Total Litres</p>
          <p className="text-2xl font-bold text-blue-600">{totalLitres.toFixed(2)}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-600">Total Amount</p>
          <p className="text-2xl font-bold text-green-600">TZS {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-600">Total Paid</p>
          <p className="text-2xl font-bold text-green-600">TZS {totalPayment.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center gap-1">
            <p className="text-sm text-gray-600">Balance Due</p>
            <div className="group relative">
              <Info className="h-3 w-3 text-gray-400 cursor-help" />
              <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-56 p-2 bg-gray-800 text-white text-xs rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                Total Paid − Fuel Received (not Total Amount).
              </div>
            </div>
          </div>
          <p className={`text-2xl font-bold ${totalBalance < 0 ? 'text-red-600' : 'text-green-600'}`}>TZS {totalBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
        </div>
      </div>

      {/* Orders Table with Payment Methods */}
      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Batch</th>
                <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase">Truck</th>
                <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">Litres</th>
                <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">Rate</th>
                <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">Credit</th>
                <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase bg-blue-50">Cash</th>
                <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase bg-blue-50">Bank</th>
                <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase bg-blue-50">Mobile</th>
                <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase bg-amber-50">Other</th>
                <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">Paid</th>
                <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase">Balance</th>
                <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase bg-yellow-50">
                  <div className="flex items-center justify-end gap-1">
                    Fuel Rec
                    <Tooltip content="Fuel Received: Actual amount from PTS when order was printed" />
                  </div>
                </th>
                <th className="px-3 py-3 text-center text-xs font-medium text-gray-500 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={14} className="px-3 py-8 text-center text-gray-500">
                    No orders found for this customer
                  </td>
                </tr>
              ) : (
                <>
                  {orders.map((order) => (
                    <tr key={order.order_id} className="hover:bg-gray-50">
                      <td className="px-3 py-3 text-sm text-gray-900">
                        {new Date(order.order_date).toLocaleDateString('en-GB')}
                      </td>
                      <td className="px-3 py-3 text-sm text-gray-900">{order.batch_number}</td>
                      <td className="px-3 py-3 text-sm text-gray-900">{order.truck_plate}</td>
                      <td className="px-3 py-3 text-sm text-right text-gray-900">{order.volume.toFixed(2)}</td>
                      <td className="px-3 py-3 text-sm text-right text-gray-900">{order.price.toFixed(2)}</td>
                      <td className="px-3 py-3 text-sm text-right text-gray-900">
                        {order.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-3 py-3 text-sm text-right text-green-600 bg-blue-50/50">
                        {order.cash_payment > 0 ? order.cash_payment.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}
                      </td>
                      <td className="px-3 py-3 text-sm text-right text-blue-600 bg-blue-50/50">
                        {order.bank_payment > 0 ? order.bank_payment.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}
                      </td>
                      <td className="px-3 py-3 text-sm text-right text-purple-600 bg-blue-50/50">
                        {order.mobile_payment > 0 ? order.mobile_payment.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}
                      </td>
                      <td className="px-3 py-3 text-sm text-right text-amber-600 bg-amber-50/50">
                        {(order.other_payment ?? 0) > 0 ? (order.other_payment ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}
                      </td>
                      <td className="px-3 py-3 text-sm text-right text-gray-900 font-medium">
                        {order.paid_amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-3 py-3 text-sm text-right font-semibold text-red-600">
                        {order.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-3 py-3 text-sm text-right text-yellow-600 font-medium bg-yellow-50/50">
                        {order.transaction_amount > 0 ? order.transaction_amount.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <StatusBadge status={order.payment_status || 'unpaid'} size="sm" />
                      </td>
                    </tr>
                  ))}
                  {/* Totals Row */}
                  <tr className="bg-gray-100 font-bold">
                    <td className="px-3 py-3 text-sm text-gray-900" colSpan={3}>TOTAL</td>
                    <td className="px-3 py-3 text-sm text-right text-gray-900">{totalLitres.toFixed(2)}</td>
                    <td className="px-3 py-3 text-sm text-right text-gray-900">-</td>
                    <td className="px-3 py-3 text-sm text-right text-gray-900">
                      {totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-3 text-sm text-right text-green-600 bg-blue-50/50">
                      {totalCash.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-3 text-sm text-right text-blue-600 bg-blue-50/50">
                      {totalBank.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-3 text-sm text-right text-purple-600 bg-blue-50/50">
                      {totalMobile.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-3 text-sm text-right text-amber-600 bg-amber-50/50">
                      {otherDisplay.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-3 text-sm text-right text-gray-900">
                      {totalPayment.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-3 text-sm text-right font-semibold">
                      {totalBalance < 0 ? (
                        <span className="text-red-600">{totalBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                      ) : (
                        <span className="text-green-600">+{totalBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-sm text-right text-yellow-600 bg-yellow-50/50">
                      {totalFuelReceived.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td></td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CustomerDetails;
