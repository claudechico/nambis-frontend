import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Save, X } from 'lucide-react';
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

interface Order {
  order_id: number;
  batch_number: string;
  customer_name: string;
  customer_id: number;
  product_name: string;
  order_date: string;
}

const PaymentEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    order_id: '',
    customer_id: '',
    amount: '',
    payment_type: '',
    payment_date: '',
    reference: '',
    notes: ''
  });

  const { token } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    fetchPayment();
    fetchOrders();
  }, [id]);

  const fetchPayment = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/payments`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      // Find the specific payment from the list
      const foundPayment = response.data.find((p: Payment) => p.payment_id === parseInt(id!));
      
      if (foundPayment) {
        setPayment(foundPayment);
        setFormData({
          order_id: foundPayment.order_id.toString(),
          customer_id: foundPayment.customer_id.toString(),
          amount: foundPayment.amount.toString(),
          payment_type: foundPayment.payment_type,
          payment_date: foundPayment.payment_date.split('T')[0], // Format for date input
          reference: foundPayment.reference || '',
          notes: foundPayment.notes || ''
        });
      } else {
        setError('Payment not found');
      }
      
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch payment details');
      setLoading(false);
    }
  };

  const fetchOrders = async () => {
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOrders(response.data);
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      await axios.put(`${import.meta.env.VITE_ROUTE_API_URL}/payments/${id}`, {
        order_id: parseInt(formData.order_id),
        customer_id: parseInt(formData.customer_id),
        amount: parseFloat(formData.amount),
        payment_type: formData.payment_type,
        payment_date: formData.payment_date,
        reference: formData.reference,
        notes: formData.notes
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      navigate('/dashboard/payments');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update payment');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center items-center h-64">Loading...</div>;
  if (error && !payment) return <div className="text-gray-800 text-center">{error}</div>;
  if (!payment) return <div className="text-gray-800 text-center">Payment not found</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <button
            onClick={() => navigate('/dashboard/payments')}
            className="p-2 rounded-full text-gray-700 hover:bg-gray-200 transition-colors mr-4"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mt-4">Edit Payment</h1>
            <p className="text-gray-600">Payment ID: #{payment.payment_id}</p>
          </div>
        </div>
      </div>

      {/* Edit Form */}
      <div className="bg-white shadow-md rounded-lg p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-4 bg-gray-100 text-gray-800 border rounded-lg">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Order Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Order *
              </label>
              <select
                name="order_id"
                value={formData.order_id}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
                required
              >
                <option value="">Select an order</option>
                {orders.map(order => (
                  <option key={order.order_id} value={order.order_id}>
                    {order.batch_number} - {order.customer_name} ({order.product_name})
                  </option>
                ))}
              </select>
            </div>

            {/* Amount */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Amount (Tsh) *
              </label>
              <input
                type="number"
                name="amount"
                value={formData.amount}
                onChange={handleInputChange}
                step="0.01"
                min="0"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
                required
              />
            </div>

            {/* Payment Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Payment Type *
              </label>
              <select
                name="payment_type"
                value={formData.payment_type}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
                required
              >
                <option value="">Select payment type</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="mobile_money">Mobile Money</option>
              </select>
            </div>

            {/* Payment Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                name="payment_date"
                value={formData.payment_date}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
                required
              />
            </div>

            {/* Reference */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reference
              </label>
              <input
                type="text"
                name="reference"
                value={formData.reference}
                onChange={handleInputChange}
                placeholder="Transaction reference, receipt number, etc."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleInputChange}
              rows={3}
              placeholder="Additional notes about this payment..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-gray-500"
            />
          </div>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={() => navigate('/dashboard/payments')}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 transition-colors"
              disabled={saving}
            >
              <X className="h-4 w-4 mr-2 inline" />
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 transition-colors flex items-center"
              disabled={saving}
            >
              <Save className="h-4 w-4 mr-2" />
              {saving ? 'Updating...' : 'Update Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PaymentEdit;
