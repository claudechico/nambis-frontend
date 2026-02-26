import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Eye, Calendar, CreditCard, User, Package } from 'lucide-react';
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

const PaymentView: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const { token } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    fetchPayment();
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
      } else {
        setError('Payment not found');
      }
      
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch payment details');
      setLoading(false);
    }
  };

  if (loading) return <div className="flex justify-center items-center h-64">Loading...</div>;
  if (error) return <div className="text-gray-800 text-center">{error}</div>;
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
            <h1 className="text-2xl font-bold text-gray-800 flex items-center mt-4">
              <Eye className="h-6 w-6 mr-2" />
              Payment Details
            </h1>
            <p className="text-gray-600">Payment ID: #{payment.payment_id}</p>
          </div>
        </div>
        <button
          onClick={() => navigate(`/dashboard/payments/${payment.payment_id}/edit`)}
          className="px-4 py-2 bg-black text-white rounded-md hover:bg-gray-800 transition-colors"
        >
          Edit Payment
        </button>
      </div>

      {/* Payment Information */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Details Card */}
        <div className="bg-white shadow-md rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
            <CreditCard className="h-5 w-5 mr-2" />
            Payment Information
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-500">Amount</label>
              <p className="text-xl font-bold text-gray-900">
                Tsh {parseFloat(payment.amount.toString()).toLocaleString()}
              </p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-500">Payment Type</label>
              <span className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${
                payment.payment_type === 'cash' ? 'bg-gray-100 text-gray-800' :
                payment.payment_type === 'card' ? 'bg-gray-100 text-gray-800' :
                payment.payment_type === 'bank_transfer' ? 'bg-gray-100 text-gray-800' :
                'bg-gray-100 text-gray-800'
              }`}>
                {payment.payment_type}
              </span>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-500">Payment Date</label>
              <p className="text-gray-900 flex items-center">
                <Calendar className="h-4 w-4 mr-2" />
                {new Date(payment.payment_date).toLocaleDateString('en-GB')}
              </p>
            </div>
            
            {payment.reference && (
              <div>
                <label className="block text-sm font-medium text-gray-500">Reference</label>
                <p className="text-gray-900">{payment.reference}</p>
              </div>
            )}
            
            {payment.notes && (
              <div>
                <label className="block text-sm font-medium text-gray-500">Notes</label>
                <p className="text-gray-900">{payment.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Order & Customer Details Card */}
        <div className="bg-white shadow-md rounded-lg p-6">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
            <Package className="h-5 w-5 mr-2" />
            Order & Customer Details
          </h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-500">Customer</label>
              <div className="flex items-center">
                <User className="h-4 w-4 mr-2 text-gray-500" />
                <div>
                  <p className="text-gray-900 font-medium">{payment.customer_name}</p>
                  <p className="text-sm text-gray-500">TIN: {payment.customer_tin}</p>
                </div>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-500">Order Details</label>
              <div className="space-y-2">
                <p className="text-gray-900">
                  <span className="font-medium">Batch:</span> {payment.batch_number}
                </p>
                <p className="text-gray-900">
                  <span className="font-medium">Product:</span> {payment.product_name}
                </p>
                <p className="text-gray-900">
                  <span className="font-medium">Order Date:</span> {new Date(payment.order_date).toLocaleDateString('en-GB')}
                </p>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-500">Created At</label>
              <p className="text-gray-900">
                {new Date(payment.created_at).toLocaleString('en-GB')}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentView;
