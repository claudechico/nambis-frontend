import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import { Eye, Loader2, AlertCircle, CheckCircle, Clock } from 'lucide-react';

interface PaymentWithProof {
  payment_id: number;
  order_id: number;
  customer_id: number;
  customer_name: string;
  amount: number;
  payment_date: string;
  reference: string | null;
  payment_proof_original_name: string | null;
  payment_proof_status: string;
  payment_proof_approved_at: string | null;
  created_at: string;
  is_last_7_days: boolean;
}

const PaymentProofs: React.FC = () => {
  const { token } = useSelector((state: RootState) => state.auth);
  const role = useSelector((state: RootState) => state.auth.role);
  const [payments, setPayments] = useState<PaymentWithProof[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approvingId, setApprovingId] = useState<number | null>(null);
  const [approveModal, setApproveModal] = useState<{ payment: PaymentWithProof } | null>(null);
  const [invoiceAmount, setInvoiceAmount] = useState('');

  const fetchProofs = async () => {
    if (role !== 'super_admin') return;
    try {
      setLoading(true);
      const res = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/admin/payment-proofs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPayments(res.data.payments || []);
    } catch (e: any) {
      setError(e.response?.data?.message || 'Failed to load payment proofs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProofs();
  }, [token, role]);

  const viewProof = (paymentId: number) => {
    if (!token) {
      setError('Please log in again to view proof files.');
      return;
    }
    const url = `${import.meta.env.VITE_ROUTE_API_URL}/admin/payment-proof/${paymentId}/file?token=${encodeURIComponent(token)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openApproveModal = (payment: PaymentWithProof) => {
    setApproveModal({ payment });
    setInvoiceAmount('');
    setError('');
  };

  const approveProof = async (paymentId: number, amountFromInvoice?: number) => {
    try {
      setApprovingId(paymentId);
      setError('');
      const body = amountFromInvoice != null && amountFromInvoice > 0 ? { amount: amountFromInvoice } : {};
      await axios.put(
        `${import.meta.env.VITE_ROUTE_API_URL}/admin/payment-proof/${paymentId}/approve`,
        body,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setApproveModal(null);
      setInvoiceAmount('');
      await fetchProofs();
    } catch (e: any) {
      setError(e.response?.data?.message || 'Failed to approve');
    } finally {
      setApprovingId(null);
    }
  };

  const submitApprove = () => {
    if (!approveModal) return;
    const trimmed = invoiceAmount.trim();
    if (trimmed) {
      const parsed = parseFloat(trimmed.replace(/,/g, ''));
      if (Number.isNaN(parsed) || parsed <= 0) {
        setError('Enter a valid amount greater than 0.');
        return;
      }
      approveProof(approveModal.payment.payment_id, parsed);
    } else {
      approveProof(approveModal.payment.payment_id);
    }
  };

  if (role !== 'super_admin') {
    return (
      <div className="p-6 flex items-center gap-2 text-red-600">
        <AlertCircle className="h-5 w-5" />
        <span>Access denied. Super admin only.</span>
      </div>
    );
  }

  if (loading && payments.length === 0) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  const pendingLast7 = payments.filter((p) => p.payment_proof_status === 'pending' && p.is_last_7_days);

  const renderRow = (p: PaymentWithProof) => (
    <tr key={p.payment_id} className="hover:bg-gray-50">
      <td className="px-4 py-3 text-sm text-gray-900">#{p.payment_id}</td>
      <td className="px-4 py-3 text-sm text-gray-900">{p.customer_name}</td>
      <td className="px-4 py-3 text-sm text-gray-900">{p.order_id}</td>
      <td className="px-4 py-3 text-sm text-right text-gray-900">
        {p.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
      </td>
      <td className="px-4 py-3 text-sm text-gray-500">
        {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}
      </td>
      <td className="px-4 py-3 text-sm text-gray-600 truncate max-w-[160px]" title={p.payment_proof_original_name || ''}>
        {p.payment_proof_original_name || '—'}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${
            p.payment_proof_status === 'approved'
              ? 'bg-green-100 text-green-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          {p.payment_proof_status === 'approved' ? (
            <><CheckCircle className="h-3 w-3" /> Approved</>
          ) : (
            <><Clock className="h-3 w-3" /> Pending</>
          )}
        </span>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => viewProof(p.payment_id)}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-sm font-medium text-emerald-700 bg-emerald-50 rounded-lg hover:bg-emerald-100"
          >
            <Eye className="h-4 w-4" />
            View
          </button>
          {p.payment_proof_status === 'pending' && (
            <button
              onClick={() => openApproveModal(p)}
              disabled={approvingId === p.payment_id}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
            >
              {approvingId === p.payment_id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              Approve
            </button>
          )}
        </div>
      </td>
    </tr>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Payment proofs for approval</h1>
        <p className="text-sm text-gray-600 mt-1">View PDF or image proofs uploaded by customers and approve payments. Last 7 days shown at top.</p>
      </div>
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Approve modal: optional manual amount or leave blank for auto-extract from PDF */}
      {approveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Approve payment proof</h3>
            <p className="text-sm text-gray-600 mb-4">
              Enter the amount from the invoice to use it, or leave blank to read it automatically from the PDF.
            </p>
            <p className="text-sm text-gray-700 mb-2">
              <span className="font-medium">Current amount:</span>{' '}
              TZS {approveModal.payment.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </p>
            <label className="block text-sm font-medium text-gray-700 mb-1">Amount from invoice (TZS)</label>
            <input
              type="text"
              inputMode="numeric"
              placeholder="Leave blank for automatic"
              value={invoiceAmount}
              onChange={(e) => setInvoiceAmount(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
            <p className="text-xs text-gray-500 mt-1">Manual: enter amount. Automatic: leave blank (PDF only).</p>
            <div className="flex gap-3 mt-6">
              <button
                type="button"
                onClick={() => { setApproveModal(null); setInvoiceAmount(''); setError(''); }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitApprove}
                disabled={approvingId === approveModal.payment.payment_id}
                className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
              >
                {approvingId === approveModal.payment.payment_id ? 'Approving…' : 'Approve'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top list: Pending approval (last 7 days) */}
      {pendingLast7.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-amber-200 bg-amber-100/80">
            <h2 className="font-semibold text-amber-900">Pending approval — last 7 days</h2>
            <p className="text-sm text-amber-800">View the PDF/image, click Approve, then enter the amount manually or leave blank to read it from the PDF automatically.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-amber-200">
              <thead className="bg-amber-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-amber-800 uppercase">Payment ID</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-amber-800 uppercase">Customer</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-amber-800 uppercase">Order ID</th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-amber-800 uppercase">Amount</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-amber-800 uppercase">Date</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-amber-800 uppercase">File</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-amber-800 uppercase">Status</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-amber-800 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {pendingLast7.map(renderRow)}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* All payment proofs */}
      <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
          <h2 className="font-semibold text-gray-900">All payment proofs</h2>
          <p className="text-sm text-gray-600">Pending items first, then by date (newest first).</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Payment ID</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Amount (TZS)</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">File name</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                    No payment proofs yet. Customers can attach a PDF or image when they pay from My Payments.
                  </td>
                </tr>
              ) : (
                payments.map(renderRow)
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PaymentProofs;
