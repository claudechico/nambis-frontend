import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { CheckCircle, XCircle, Trash, ArrowLeft } from 'lucide-react';
import { useSelector } from 'react-redux';

interface Order {
  order_id: number;
  batch_number: string;
  order_date: string;
  customer_name: string;
  product_name: string;
  truck_plate: string;
  truck_volume: number;
  order_status: string;
  rejection_reason?: string;
}

interface RootState {
  auth: {
    token: string;
    role: string;
    data: unknown;
  };
}

const BatchDetails = () => {
  const { batchNumber } = useParams<{ batchNumber: string }>();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { token, role, data } = useSelector((state: RootState) => state.auth);
  const navigate = useNavigate();

  // Fetch orders (either all orders for admin or customer orders for customer)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fetchOrders = useCallback(async () => {
    try {
      const endpoint =
        role === 'customer'
          ? `/orders/customer/${(data as any)?.data?.customer_id}`
          : '/orders';
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const batchOrders = response.data.filter((order: Order) => order.batch_number === batchNumber);
      setOrders(batchOrders);
      setLoading(false);
    } catch (err) {
      setError('Failed to fetch batch orders');
      setLoading(false);
    }
  }, [role, data, token, batchNumber]);

  useEffect(() => {
    fetchOrders();
  }, [batchNumber, fetchOrders]);

  // Handle cancel truck (vehicle) removal.
  const handleCancelTruck = async (orderId: number) => {
    if (!window.confirm('Are you sure you want to cancel this truck from the batch?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_ROUTE_API_URL}/orders/${orderId}/vehicle`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchOrders();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      setError('Failed to cancel truck');
    }
  };

  // Return to batch management page
  const handleBack = () => {
    navigate('/dashboard/batches/');
  };

  const getStatusIcon = (status: string) => {
    if (status === 'completed') {
      return <CheckCircle className="w-5 h-5 text-green-600" />;
    } else if (status === 'pending') {
      return <XCircle className="w-5 h-5 text-yellow-600" />;
    } else {
      return null;
    }
  };

  if (loading) return <div className="flex justify-center items-center h-64">Loading ...</div>;
  if (error) return <div className="text-red-500 text-center">{error}</div>;

  return (
    <div className="p-4 space-y-6">
      <button onClick={handleBack} className="flex items-center text-red-600 hover:text-red-900">
        <ArrowLeft className="w-5 h-5 mr-2" />
        Back to Batches
      </button>
      <h1 className="text-2xl font-bold text-gray-800 mt-4">Batch Details: {batchNumber}</h1>
      {orders.length === 0 ? (
        <div>No orders found for this batch.</div>
      ) : (
        <table className="min-w-full divide-y divide-gray-200 shadow-md rounded-lg overflow-hidden">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Truck Plate</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Order Date</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Truck Volume</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {orders.map(order => (
              <tr key={order.order_id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{order.truck_plate}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {new Date(order.order_date).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric'
                  }).replace(/ /g, '-')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{order.product_name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {Math.floor(order.truck_volume)} L
                </td>
                <td className="px-6 py-4 whitespace-nowrap flex items-center">
                  {getStatusIcon(order.order_status)}
                  <span className="ml-2 capitalize text-sm">{order.order_status}</span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {order.order_status === 'pending' && (
                    <button 
                      onClick={() => handleCancelTruck(order.order_id)}
                      className="flex items-center text-red-600 hover:text-red-800"
                    >
                      <Trash className="w-5 h-5 mr-1" />
                      Cancel Truck
                    </button>
                  )}
                  {order.order_status === 'completed' && (
                    <span className="text-green-600 text-sm">Truck Completed</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default BatchDetails;
