import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Save, ArrowLeft, Search, DollarSign, CreditCard, Smartphone, Building, Wallet, CheckCircle, Calendar, FileText, User, Package, CheckSquare, Square } from 'lucide-react';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store/store';
import Select from 'react-select';

interface Customer {
  customer_id: number;
  customer_name: string;
  customer_tin: string;
  location: string;
}

interface Order {
  order_id: number;
  batch_number: string;
  customer_id?: number | null;
  customer_tin?: string | null;
  customer_name: string;
  product_name: string;
  order_date: string;
  volume?: number;
  expected_total?: number;
  transaction_amount?: number; // Amount from PTS (fuel received) - only for printed orders
  paid_amount?: number;
  remaining_amount?: number;
}

interface Batch {
  batch_number: string;
  orders: Order[];
  total_expected: number;
  total_paid: number;
  total_remaining: number;
  customer_id?: number | null;
  customer_tin?: string | null;
  customer_name: string;
  product_name: string;
}

const CreatePayment: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [filteredBatches, setFilteredBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    order_ids: [] as number[],
    customer_id: '',
    amount: '',
    payment_type: '',
    payment_method: 'cash',
    payment_date: new Date().toISOString().split('T')[0],
    reference: '',
    notes: '',
    batch_number: ''
  });

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
  const [selectedBatches, setSelectedBatches] = useState<Batch[]>([]);

  const { token } = useSelector((state: RootState) => state.auth);
  const navigate = useNavigate();

  useEffect(() => {
    fetchCustomers();
    fetchOrders();
  }, []);

  useEffect(() => {
    const batchMap = new Map<string, Batch>();
    
    orders.forEach(order => {
      const batchNum = order.batch_number;
      if (!batchMap.has(batchNum)) {
        batchMap.set(batchNum, {
          batch_number: batchNum,
          orders: [],
          total_expected: 0,
          total_paid: 0,
          total_remaining: 0,
          customer_id: order.customer_id,
          customer_tin: order.customer_tin,
          customer_name: order.customer_name,
          product_name: order.product_name
        });
      }
      
      const batch = batchMap.get(batchNum)!;
      batch.orders.push(order);
      // Use transaction_amount for printed orders, 0 for unprinted orders
      const orderExpectedTotal = (order.transaction_amount && order.transaction_amount > 0) ? order.transaction_amount : 0;
      batch.total_expected += orderExpectedTotal;
      batch.total_paid += parseFloat(order.paid_amount?.toString()) || 0;
      batch.total_remaining += parseFloat(order.remaining_amount?.toString()) || (orderExpectedTotal - (parseFloat(order.paid_amount?.toString()) || 0));
    });
    
    setBatches(Array.from(batchMap.values()));
  }, [orders]);

  useEffect(() => {
    if (selectedCustomer) {
      const customerBatches = batches.filter(batch => {
        return (
          (batch.customer_id != null && batch.customer_id === selectedCustomer.customer_id) ||
          (batch.customer_tin && selectedCustomer.customer_tin && batch.customer_tin === selectedCustomer.customer_tin) ||
          (batch.customer_name && batch.customer_name === selectedCustomer.customer_name)
        );
      });
      setFilteredBatches(customerBatches);
      
      // For cash and bank payments, automatically select all batches and calculate total
      if ((formData.payment_method === 'cash' || formData.payment_method === 'bank') && customerBatches.length > 0) {
        setSelectedBatches(customerBatches);
        const allOrderIds = customerBatches.flatMap(b => b.orders.map(o => o.order_id));
        const totalRemaining = customerBatches.reduce((sum, b) => sum + b.total_remaining, 0);
        
        setFormData(prev => ({
          ...prev,
          order_ids: allOrderIds,
          customer_id: selectedCustomer.customer_id.toString(),
          amount: totalRemaining > 0 ? totalRemaining.toString() : prev.amount,
          batch_number: ''
        }));
      }
    } else {
      setFilteredBatches([]);
      if (formData.payment_method === 'cash' || formData.payment_method === 'bank') {
        setSelectedBatches([]);
        setFormData(prev => ({
          ...prev,
          order_ids: [],
          amount: ''
        }));
      }
    }
  }, [selectedCustomer, batches, formData.payment_method]);

  const fetchCustomers = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/customers`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setCustomers(response.data);
    } catch (err) {
      console.error('Failed to fetch customers');
    }
  };

  const fetchOrders = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(response.data);
    } catch (err) {
      console.error('Failed to fetch orders');
    }
  };

  const handleCustomerChange = (customer: Customer | null) => {
    setSelectedCustomer(customer);
    setSelectedBatch(null);
    setSelectedBatches([]);
    setFormData({
      ...formData,
      customer_id: customer ? customer.customer_id.toString() : '',
      order_ids: [],
      batch_number: '',
      amount: ''
    });
    // The useEffect will handle auto-selecting batches for cash/bank payments
  };

  const handleBatchChange = (batch: Batch | null) => {
    setSelectedBatch(batch);
    if (batch) {
      const foundCustomer = customers.find(c => (
        (batch.customer_id != null && c.customer_id === batch.customer_id) ||
        (batch.customer_tin && c.customer_tin === batch.customer_tin) ||
        (batch.customer_name && c.customer_name === batch.customer_name)
      )) || null;
      const resolvedCustomer = foundCustomer || selectedCustomer || null;
      setSelectedCustomer(resolvedCustomer);
      const resolvedCustomerId = resolvedCustomer?.customer_id ?? (batch.customer_id != null ? batch.customer_id : null);
      
      const orderIds = batch.orders.map(o => o.order_id);
      
      setFormData({
        ...formData,
        order_ids: orderIds,
        customer_id: resolvedCustomerId != null ? String(resolvedCustomerId) : '',
        batch_number: batch.batch_number,
        amount: batch.total_remaining > 0 ? batch.total_remaining.toString() : formData.amount
      });
    } else {
      setFormData({
        ...formData,
        order_ids: [],
        customer_id: '',
        batch_number: '',
        amount: ''
      });
    }
  };
  
  const handleBulkBatchToggle = (batch: Batch) => {
    // For cash and bank payments, batch selection is automatic - no manual toggling
    if (formData.payment_method === 'cash' || formData.payment_method === 'bank') {
      return; // Do nothing - batches are automatically selected
    }
    
    if (formData.payment_method === 'mobile') {
      setSelectedBatch(batch);
      setSelectedBatches([]);
      handleBatchChange(batch);
      return;
    }
    
    const isSelected = selectedBatches.some(b => b.batch_number === batch.batch_number);
    let newSelectedBatches: Batch[];
    
    if (isSelected) {
      newSelectedBatches = selectedBatches.filter(b => b.batch_number !== batch.batch_number);
    } else {
      newSelectedBatches = [...selectedBatches, batch];
    }
    
    setSelectedBatches(newSelectedBatches);
    
    const allOrderIds = newSelectedBatches.flatMap(b => b.orders.map(o => o.order_id));
    const totalRemaining = newSelectedBatches.reduce((sum, b) => sum + b.total_remaining, 0);
    
    const firstBatch = newSelectedBatches[0];
    const foundCustomer = firstBatch ? customers.find(c => (
      (firstBatch.customer_id != null && c.customer_id === firstBatch.customer_id) ||
      (firstBatch.customer_tin && c.customer_tin === firstBatch.customer_tin) ||
      (firstBatch.customer_name && c.customer_name === firstBatch.customer_name)
    )) : null;
    
    setFormData({
      ...formData,
      order_ids: allOrderIds,
      customer_id: foundCustomer?.customer_id.toString() || formData.customer_id,
      amount: totalRemaining > 0 ? totalRemaining.toString() : formData.amount,
      batch_number: newSelectedBatches.length === 1 ? newSelectedBatches[0].batch_number : ''
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (formData.order_ids.length === 0) {
        throw new Error(formData.payment_method === 'mobile' 
          ? 'Please select a batch for mobile money payment'
          : 'Please select at least one batch for bulk payment');
      }

      const payload: any = {
        order_ids: formData.order_ids,
        amount: parseFloat(formData.amount),
        payment_type: formData.payment_type,
        payment_method: formData.payment_method,
        payment_date: formData.payment_date,
        reference: formData.reference,
        notes: formData.notes,
        batch_number: formData.batch_number
      };

      if (formData.customer_id && formData.customer_id.trim() !== '') {
        const cid = parseInt(formData.customer_id);
        if (!isNaN(cid)) payload.customer_id = cid;
      }

      await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/payments`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (formData.customer_id) {
        navigate(`/dashboard/customers/${formData.customer_id}`);
      } else {
        navigate('/dashboard/payments');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create payment');
    } finally {
      setLoading(false);
    }
  };

  const customerOptions = customers.map(customer => ({
    value: customer.customer_id,
    label: `${customer.customer_name} (TIN: ${customer.customer_tin})`,
    customer: customer
  }));

  const batchOptions = filteredBatches.map(batch => {
    return {
      value: batch.batch_number,
      label: `${batch.batch_number} - ${batch.product_name} (Orders: ${batch.orders.length}) | Balance: TZS ${batch.total_remaining.toLocaleString()}`,
      batch: batch
    };
  });

  const paymentTypes = [
    { value: 'cash', label: 'Cash', icon: <Wallet className="h-4 w-4" /> },
    { value: 'bank_transfer', label: 'Bank Transfer', icon: <Building className="h-4 w-4" /> },
    { value: 'mobile_money', label: 'Mobile Money', icon: <Smartphone className="h-4 w-4" /> },
    { value: 'cheque', label: 'Cheque', icon: <CreditCard className="h-4 w-4" /> },
    { value: 'card', label: 'Card', icon: <CreditCard className="h-4 w-4" /> }
  ];

  const paymentMethods = [
    { value: 'cash', label: 'Cash', icon: <Wallet className="h-5 w-5" />, color: 'bg-green-50 border-green-500 text-green-700', hover: 'hover:bg-green-100' },
    { value: 'bank', label: 'Bank', icon: <Building className="h-5 w-5" />, color: 'bg-blue-50 border-blue-500 text-blue-700', hover: 'hover:bg-blue-100' },
    { value: 'mobile', label: 'Mobile Money', icon: <Smartphone className="h-5 w-5" />, color: 'bg-purple-50 border-purple-500 text-purple-700', hover: 'hover:bg-purple-100' }
  ];

  const totalAmount = selectedBatches.length > 0 
    ? selectedBatches.reduce((sum, b) => sum + b.total_remaining, 0)
    : selectedBatch?.total_remaining || 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-50 py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/dashboard/payments')}
            className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-4 transition-colors"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            <span className="font-medium">Back to Payments</span>
          </button>
          <div className="flex items-center space-x-3">
            <div className="p-3 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl shadow-lg">
              <DollarSign className="h-8 w-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Record Payment</h1>
              <p className="text-gray-600 mt-1">Process payment by batch for customers</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg shadow-sm">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm font-medium text-red-800">{error}</p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Customer Selection Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
            <div className="flex items-center mb-4">
              <div className="p-2 bg-blue-100 rounded-lg mr-3">
                <User className="h-5 w-5 text-blue-600" />
              </div>
              <h2 className="text-lg font-semibold text-gray-900">Customer Information</h2>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Customer <span className="text-red-500">*</span>
              </label>
              <Select
                options={customerOptions}
                value={selectedCustomer ? {
                  value: selectedCustomer.customer_id,
                  label: `${selectedCustomer.customer_name} (TIN: ${selectedCustomer.customer_tin})`,
                  customer: selectedCustomer
                } : null}
                onChange={(option) => handleCustomerChange(option?.customer || null)}
                className="basic-select"
                classNamePrefix="select"
                isSearchable={true}
                placeholder="Search and select customer..."
                styles={{
                  control: (base) => ({
                    ...base,
                    borderColor: '#e5e7eb',
                    boxShadow: 'none',
                    '&:hover': {
                      borderColor: '#3b82f6'
                    }
                  })
                }}
              />
              {selectedCustomer && (
                <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm text-blue-800">
                    <span className="font-medium">Selected:</span> {selectedCustomer.customer_name} • {selectedCustomer.location}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Batch Selection Card */}
          {selectedCustomer && (
            <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
              <div className="flex items-center mb-4">
                <div className="p-2 bg-purple-100 rounded-lg mr-3">
                  <Package className="h-5 w-5 text-purple-600" />
                </div>
                <div className="flex-1">
                  <h2 className="text-lg font-semibold text-gray-900">Batch Selection</h2>
                  <p className="text-sm text-gray-500 mt-1">
                    {formData.payment_method === 'mobile' 
                      ? 'Select a single batch for Mobile Money payment'
                      : formData.payment_method === 'cash' || formData.payment_method === 'bank'
                      ? 'All batches for this customer are automatically included'
                      : 'Select one or more batches for bulk payment'}
                  </p>
                </div>
              </div>

              {formData.payment_method === 'mobile' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Batch <span className="text-red-500">*</span>
                  </label>
                  <Select
                    options={batchOptions}
                    value={selectedBatch ? {
                      value: selectedBatch.batch_number,
                      label: `${selectedBatch.batch_number} - ${selectedBatch.product_name}`,
                      batch: selectedBatch
                    } : null}
                    onChange={(option) => handleBatchChange(option?.batch || null)}
                    className="basic-select"
                    classNamePrefix="select"
                    isSearchable={true}
                    placeholder="Search and select batch..."
                    styles={{
                      control: (base) => ({
                        ...base,
                        borderColor: '#e5e7eb',
                        boxShadow: 'none',
                        '&:hover': {
                          borderColor: '#3b82f6'
                        }
                      })
                    }}
                  />
                  {selectedBatch && (
                    <div className="mt-4 p-4 bg-gradient-to-r from-purple-50 to-purple-100 rounded-xl border-2 border-purple-300">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-purple-700">Batch Number</p>
                          <p className="text-2xl font-bold text-purple-900 mt-1">{selectedBatch.batch_number}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium text-purple-700">Amount Due</p>
                          <p className="text-2xl font-bold text-purple-900 mt-1">
                            TZS {selectedBatch.total_remaining.toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div className="mb-3">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Batch Information
                      <span className="text-xs text-gray-500 ml-2">(All batches automatically included for {formData.payment_method === 'cash' ? 'Cash' : 'Bank'} payments)</span>
                  </label>
                    <div className="p-4 bg-blue-50 rounded-xl border-2 border-blue-200">
                      <p className="text-sm text-blue-800 mb-2">
                        <span className="font-semibold">All batches for this customer will be included automatically.</span>
                      </p>
                      <p className="text-xs text-blue-600">
                        Total: <span className="font-bold">{filteredBatches.length} batch{filteredBatches.length !== 1 ? 'es' : ''}</span> • 
                        {' '}<span className="font-bold">{filteredBatches.reduce((sum, b) => sum + b.orders.length, 0)} order{filteredBatches.reduce((sum, b) => sum + b.orders.length, 0) !== 1 ? 's' : ''}</span> • 
                        {' '}Total Amount: <span className="font-bold text-lg">TZS {filteredBatches.reduce((sum, b) => sum + b.total_remaining, 0).toLocaleString()}</span>
                      </p>
                    </div>
                  </div>
                  
                  {/* Show batches list (read-only) for information */}
                  {filteredBatches.length > 0 && (
                    <div className="space-y-2 max-h-60 overflow-y-auto border border-gray-200 rounded-xl p-3 bg-gray-50">
                      {filteredBatches.map((batch) => (
                          <div
                            key={batch.batch_number}
                          className="p-3 rounded-lg border border-gray-200 bg-white"
                          >
                            <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <CheckCircle className="h-4 w-4 text-green-500" />
                              <div>
                                  <div className="flex items-center space-x-2">
                                    <span className="font-semibold text-gray-900">{batch.batch_number}</span>
                                    <span className="text-sm text-gray-600">•</span>
                                    <span className="text-sm text-gray-600">{batch.product_name}</span>
                                  </div>
                                  <div className="mt-1 text-xs text-gray-500">
                                    {batch.orders.length} order{batch.orders.length !== 1 ? 's' : ''} • 
                                    Balance: <span className="font-medium text-gray-700">TZS {batch.total_remaining.toLocaleString()}</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                  )}
                  
                  {filteredBatches.length === 0 && (
                    <div className="p-4 bg-yellow-50 rounded-xl border-2 border-yellow-200">
                      <p className="text-sm text-yellow-800 text-center">
                        {!selectedCustomer ? 'Please select a customer first' : 'No batches available for this customer'}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Payment Details Card */}
          <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
            <div className="flex items-center mb-6">
              <div className="p-2 bg-green-100 rounded-lg mr-3">
                <CreditCard className="h-5 w-5 text-green-600" />
              </div>
              <h2 className="text-lg font-semibold text-gray-900">Payment Details</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Payment Method */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-3">
                  Payment Method <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-3 gap-4">
                  {paymentMethods.map(method => (
                    <button
                      key={method.value}
                      type="button"
                      onClick={() => {
                        if (method.value === 'mobile') {
                          setSelectedBatches([]);
                          setSelectedBatch(null);
                        } else {
                          setSelectedBatch(null);
                          // For cash/bank, auto-select all batches if customer is selected
                          if (selectedCustomer) {
                            const customerBatches = batches.filter(batch => {
                              return (
                                (batch.customer_id != null && batch.customer_id === selectedCustomer.customer_id) ||
                                (batch.customer_tin && selectedCustomer.customer_tin && batch.customer_tin === selectedCustomer.customer_tin) ||
                                (batch.customer_name && batch.customer_name === selectedCustomer.customer_name)
                              );
                            });
                            setSelectedBatches(customerBatches);
                            const allOrderIds = customerBatches.flatMap(b => b.orders.map(o => o.order_id));
                            const totalRemaining = customerBatches.reduce((sum, b) => sum + b.total_remaining, 0);
                            setFormData({
                              ...formData, 
                              payment_method: method.value,
                              order_ids: allOrderIds,
                              batch_number: '',
                              amount: totalRemaining > 0 ? totalRemaining.toString() : ''
                            });
                            return;
                          }
                        }
                        setFormData({
                          ...formData, 
                          payment_method: method.value,
                          order_ids: [],
                          batch_number: '',
                          amount: ''
                        });
                      }}
                      className={`flex flex-col items-center justify-center px-4 py-4 rounded-xl border-2 transition-all duration-200 ${
                        formData.payment_method === method.value
                          ? `${method.color} border-current shadow-lg transform scale-105`
                          : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-md text-gray-600'
                      }`}
                    >
                      {method.icon}
                      <span className="mt-2 font-medium text-sm">{method.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Amount (TZS) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <DollarSign className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="number"
                    value={formData.amount}
                    onChange={(e) => setFormData({...formData, amount: e.target.value})}
                    className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-lg font-semibold"
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                    required
                  />
                </div>
                {selectedBatch && parseFloat(formData.amount) > selectedBatch.total_remaining && (
                  <p className="mt-2 text-sm text-amber-600 flex items-center">
                    <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                    Amount exceeds remaining balance
                  </p>
                )}
              </div>

              {/* Payment Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.payment_type}
                  onChange={(e) => setFormData({...formData, payment_type: e.target.value})}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  required
                >
                  <option value="">Select payment type</option>
                  {paymentTypes.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Date <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Calendar className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="date"
                    value={formData.payment_date}
                    onChange={(e) => setFormData({...formData, payment_date: e.target.value})}
                    className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    required
                  />
                </div>
              </div>

              {/* Batch Number */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Batch Number
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <FileText className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    type="text"
                    value={formData.batch_number}
                    onChange={(e) => setFormData({...formData, batch_number: e.target.value})}
                    className="w-full pl-12 pr-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                    placeholder="Auto-filled from batch"
                  />
                </div>
              </div>

              {/* Reference */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reference / Receipt Number
                  <span className="text-xs text-gray-500 ml-2">(Auto-generated if left empty)</span>
                </label>
                <input
                  type="text"
                  value={formData.reference}
                  onChange={(e) => setFormData({...formData, reference: e.target.value})}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Leave empty for auto-generation (RCT-0001, RCT-0002...)"
                />
                {!formData.reference && (
                  <p className="mt-1 text-xs text-gray-500">
                    Will be auto-generated as RCT-0001, RCT-0002, etc.
                  </p>
                )}
              </div>

              {/* Notes */}
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Notes
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
                  rows={3}
                  placeholder="Optional notes about this payment..."
                />
              </div>
            </div>
          </div>

          {/* Payment Summary Card */}
          {(selectedBatch || selectedBatches.length > 0) && (
            <div className="bg-gradient-to-br from-primary-50 to-primary-100 rounded-2xl shadow-lg border-2 border-primary-200 p-6">
              <div className="flex items-center mb-4">
                <div className="p-2 bg-primary-500 rounded-lg mr-3">
                  <CheckCircle className="h-5 w-5 text-white" />
                </div>
                <h2 className="text-lg font-semibold text-primary-900">Payment Summary</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-lg p-4">
                  <p className="text-sm text-gray-600">Customer</p>
                  <p className="text-lg font-semibold text-gray-900 mt-1">{selectedCustomer?.customer_name}</p>
                </div>
                {formData.payment_method === 'mobile' && selectedBatch ? (
                  <>
                    <div className="bg-white rounded-lg p-4">
                      <p className="text-sm text-gray-600">Batch Number</p>
                      <p className="text-lg font-semibold text-gray-900 mt-1">{formData.batch_number}</p>
                    </div>
                    <div className="bg-white rounded-lg p-4">
                      <p className="text-sm text-gray-600">Orders</p>
                      <p className="text-lg font-semibold text-gray-900 mt-1">{selectedBatch.orders.length} truck{selectedBatch.orders.length !== 1 ? 's' : ''}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bg-white rounded-lg p-4">
                      <p className="text-sm text-gray-600">Batches Selected</p>
                      <p className="text-lg font-semibold text-gray-900 mt-1">{selectedBatches.length}</p>
                    </div>
                    <div className="bg-white rounded-lg p-4">
                      <p className="text-sm text-gray-600">Total Orders</p>
                      <p className="text-lg font-semibold text-gray-900 mt-1">
                        {selectedBatches.reduce((sum, b) => sum + b.orders.length, 0)} truck{selectedBatches.reduce((sum, b) => sum + b.orders.length, 0) !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </>
                )}
                <div className="bg-white rounded-lg p-4">
                  <p className="text-sm text-gray-600">Payment Method</p>
                  <p className="text-lg font-semibold text-gray-900 mt-1">
                    {paymentMethods.find(m => m.value === formData.payment_method)?.label}
                  </p>
                </div>
                <div className="bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg p-4 text-white">
                  <p className="text-sm text-primary-100">Total Amount</p>
                  <p className="text-3xl font-bold mt-1">TZS {parseFloat(formData.amount || '0').toLocaleString()}</p>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end space-x-4 pt-4">
            <button
              type="button"
              onClick={() => navigate('/dashboard/payments')}
              className="px-6 py-3 border-2 border-gray-300 rounded-xl text-gray-700 bg-white hover:bg-gray-50 font-medium transition-all duration-200 hover:shadow-md"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-8 py-3 bg-gradient-to-r from-primary-600 to-primary-700 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center"
              disabled={loading || !formData.amount || !formData.payment_type || formData.order_ids.length === 0 || !formData.payment_method}
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </>
              ) : (
                <>
                  <Save className="h-5 w-5 mr-2" />
                  Record Payment
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreatePayment;
