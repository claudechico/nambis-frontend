import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../store/slices/authSlice';
import { RootState } from '../store/store';
import { useIdleTimeout } from '../hooks/useIdleTimeout';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHome,
  faUsers,
  faShoppingCart,
  faCreditCard,
  faUser,
  faGasPump,
  faClipboardList,
  faTruck,
  faSignOutAlt,
  faMoneyBillWave,
  faChartLine,
  faFileAlt,
  faReceipt
} from '@fortawesome/free-solid-svg-icons';
import AdminDashboard from './dashboard/AdminDashboard';
import CustomerDashboard from './dashboard/CustomerDashboard';
import AttendantDashboard from './dashboard/AttendantDashboard';
import CustomerPayments from './dashboard/CustomerPayments';
import CustomerList from './customers/CustomerList';
import AddCustomer from './customers/AddCustomer';
import CustomerDetails from './customers/CustomerDetails';
import OrderList from './orders/OrderList';
import NewOrder from './orders/NewOrder';
import ProductList from './products';
import AttendantList from './attendants';
import BatchManagement from './orders/ BatchManagement';
import BatchDetails from './orders/ BatchDetails';
import ReceiveTransaction from './orders/ReceiveTransaction';
import TruckManagement from './Truck/TruckManagement';
import OdometerIntelligence from './Truck/OdometerIntelligence';
import Profile from './profile';
import TransactionList from './orders/TransactionList';
import CreditManagement from './admin/payments/credit-management';
import CreatePayment from './admin/payments/create';
import PaymentView from './admin/payments/view';
import PaymentEdit from './admin/payments/edit';
import Reports from './admin/Reports';
import Expenses from './admin/Expenses';
import PaymentProofs from './admin/PaymentProofs';

const Dashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { role, data } = useSelector((state: RootState) => state.auth);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // Initialize idle timeout detection
  useIdleTimeout();
  
  // Get customer ID and name if user is a customer or manager
  const customerId = data?.data?.id || data?.data?.customer_id || data?.id || data?.customer_id;
  const customerName = (role === 'customer' && data?.data?.customer_name) 
    ? data.data.customer_name 
    : (role === 'manager' && data?.data?.manager_name)
    ? data.data.manager_name
    : null;
  
  // Log customer ID and role for debugging (Dashboard.tsx)
  useEffect(() => {
    if (customerId || role) {
      console.log('[Dashboard.tsx] Role:', role);
      console.log('[Dashboard.tsx] Full auth data:', data);
      const customerData = data?.data || data;
      console.log('[Dashboard.tsx] Customer Data:', customerData);
      console.log('[Dashboard.tsx] Customer Role:', customerData?.role);
      console.log('[Dashboard.tsx] Is Customer Admin:', role === 'customer' && customerData?.role === 'admin');
      console.log('[Dashboard.tsx] Customer ID:', customerId);
    }
  }, [customerId, data, role]);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  const menuItems = {
    admin: [
      { icon: faHome, label: 'Dashboard', path: '' },
      { icon: faUsers, label: 'Customers', path: 'customers' },
      { icon: faShoppingCart, label: 'Orders', path: 'orders' },
      { icon: faMoneyBillWave, label: 'Credit Management', path: 'payments' },
      { icon: faCreditCard, label: 'Record Payment', path: 'payments/create' },
      { icon: faCreditCard, label: 'Transactions', path: 'transactions' },
      { icon: faFileAlt, label: 'Reports', path: 'reports' },
      { icon: faReceipt, label: 'Expenses', path: 'expenses' },
      { icon: faUser, label: 'attendants', path: 'attendants' },
      { icon: faGasPump, label: 'products', path: 'products' },
      { icon: faUser, label: 'Profile', path: 'profile' },
    ],
    customer: [
      { icon: faHome, label: 'Dashboard', path: '' },
      { icon: faShoppingCart, label: 'Create Order', path: 'new-order' },
      { icon: faTruck, label: 'Truck Management', path: 'Trucks' },
      { icon: faShoppingCart, label: 'My Orders', path: 'orders' },
      { icon: faCreditCard, label: 'Transactions', path: 'transactions' },
      { icon: faMoneyBillWave, label: 'My Payments', path: 'my-payments' },
      { icon: faFileAlt, label: 'My Reports', path: 'reports' },
      { icon: faChartLine, label: 'Odometer Intelligence', path: 'odometer-intelligence' },
      { icon: faClipboardList, label: 'Batch Management', path: 'Batches' },
      { icon: faUser, label: 'Profile', path: 'profile' },
    ],
    manager: [
      { icon: faHome, label: 'Dashboard', path: '' },
      { icon: faTruck, label: 'Truck Management', path: 'Trucks' },
      { icon: faShoppingCart, label: 'My Orders', path: 'orders' },
      { icon: faCreditCard, label: 'Transactions', path: 'transactions' },
      { icon: faUser, label: 'Profile', path: 'profile' },
    ],
    attendant: [
      // { icon: faHome, label: 'Dashboard', path: '' },
      { icon: faUsers, label: 'Customers', path: 'customers' },
      { icon: faShoppingCart, label: 'Orders', path: 'orders' }, 
      { icon: faCreditCard, label: 'Transactions', path: 'transactions' },
    ],
  };

  // Block attendants from accessing web system (mobile only)
  if (role === 'attendance' || role === 'attendant') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center p-8 bg-white rounded-lg shadow-lg max-w-md">
          <h2 className="text-3xl font-bold text-red-600 mb-4">Access Denied</h2>
          <p className="text-gray-700 mb-2">Attendants can only access the mobile application.</p>
          <p className="text-gray-500 text-sm mb-6">Please use the mobile app to access your account.</p>
          <button
            onClick={handleLogout}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    );
  }

  // Customers (including those with role 'admin' in database) see customer menu
  // Super admin sees admin menu
  // Note: Customers with role 'admin' in database still have role 'customer' in auth token
  // Check if customer has admin role in database to show manager management
  // Data structure: response.data contains { token, role, id, data: customer }
  // So in Redux: state.auth.data = { token, role, id, data: customer }
  // Customer role is in: data.data.role (customer object from backend)
  const customerData = data?.data || data;
  const customerRole = customerData?.role;
  const isCustomerAdmin = role === 'customer' && customerRole === 'admin';
  
  // Build customer menu - reorder for admin customers and add manager management if customer has admin role
  const customerMenu = isCustomerAdmin 
    ? [
        { icon: faHome, label: 'Dashboard', path: '' },
        { icon: faTruck, label: 'Truck Management', path: 'Trucks' },
        { icon: faShoppingCart, label: 'My Orders', path: 'orders' },
        { icon: faCreditCard, label: 'Transactions', path: 'transactions' },
        { icon: faMoneyBillWave, label: 'My Payments', path: 'my-payments' },
        { icon: faFileAlt, label: 'My Reports', path: 'reports' },
        { icon: faChartLine, label: 'Odometer Intelligence', path: 'odometer-intelligence' },
        { icon: faClipboardList, label: 'Batch Management', path: 'Batches' },
        { icon: faUser, label: 'Profile', path: 'profile' },
        { icon: faUsers, label: 'Manager Management', path: 'customers' }
      ]
    : menuItems.customer;
  
  const superAdminMenu = [
    ...menuItems.admin,
    { icon: faFileAlt, label: 'Payment Proofs', path: 'payment-proofs' }
  ];
  const currentMenu = role === 'super_admin' 
    ? superAdminMenu 
    : role === 'manager'
    ? menuItems.manager
    : role === 'customer' 
    ? customerMenu
    : menuItems.customer; // Default to customer menu for safety

  // Add function to check if menu item is active
  const isActive = (path: string) => {
    const currentPath = location.pathname.split('/')[2] || ''; // Get the path after /dashboard/
    return currentPath === path;
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen bg-gradient-to-br from-orange-50 via-white to-gray-50">
      {/* Mobile Menu Button */}
      <div className="lg:hidden bg-gradient-to-r from-orange-600 to-orange-700 shadow-lg p-4 flex justify-between items-center">
        <h1 className="text-lg font-bold text-white tracking-tight">Nambis{customerName ? ` - ${customerName}` : ''}</h1>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg text-white hover:bg-white/10 transition-all duration-200"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>

      {/* Sidebar */}
      <div className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:block lg:w-72 bg-gradient-to-b from-orange-600 to-orange-700 shadow-xl lg:relative absolute inset-y-0 left-0 z-50 lg:z-auto`}>
        <div className="flex flex-col h-full">
          <div className="flex flex-col items-center justify-center min-h-[120px] shadow-md bg-white px-6 py-4 border-b border-orange-500/30">
            <h1 className="text-xl font-bold text-gray-900 hidden lg:block text-center leading-tight tracking-tight">Nambis</h1>
            {customerName && (
              <p className="text-sm text-gray-600 hidden lg:block mt-2 truncate w-full text-center font-medium">{customerName}</p>
            )}
            <h1 className="text-lg font-bold text-gray-900 lg:hidden">Menu</h1>
          </div>
          <nav className="flex-1 overflow-y-auto py-4">
            <ul className="px-3 space-y-1">
              {currentMenu.map((item) => (
                <li key={item.path}>
                  <button
                    onClick={() => {
                      navigate(`/dashboard/${item.path}`);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center w-full px-4 py-3 rounded-xl transition-all duration-200 font-medium
                      ${isActive(item.path) 
                        ? 'bg-white text-orange-700 shadow-md transform scale-[1.02]' 
                        : 'text-white/90 hover:bg-white/10 hover:text-white'
                      }`}
                  >
                    <FontAwesomeIcon 
                      icon={item.icon} 
                      className={`w-5 h-5 mr-3 ${isActive(item.path) ? 'text-orange-600' : 'text-white/80'}`}
                    />
                    <span className="text-sm">{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="p-4 border-t border-orange-500/30">
            <button
              onClick={handleLogout}
              className="flex items-center w-full px-4 py-3 text-white/90 rounded-xl hover:bg-white/10 hover:text-white transition-all duration-200 font-medium"
            >
              <FontAwesomeIcon icon={faSignOutAlt} className="w-5 h-5 mr-3" />
              <span className="text-sm">Logout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto bg-white">
        <div className={`p-6 lg:p-8 mx-auto pt-8 lg:pt-12 ${(location.pathname.includes('/payments') || /\/customers\/[^/]+/.test(location.pathname)) ? 'w-full max-w-full' : 'max-w-7xl'}`}>
          <Routes>
            <Route path="/" element={
              role === 'super_admin' ? <AdminDashboard /> :
              (role === 'customer' || role === 'manager') ? <CustomerDashboard /> :
              <div className="p-6 text-center">
                <h2 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h2>
                <p className="text-gray-700">Invalid user role. Please contact administrator.</p>
              </div>
            } />
            <Route path="/customers" element={<CustomerList />} />
            <Route path="/customers/add" element={<AddCustomer />} />
            <Route path="/customers/:customerId" element={<CustomerDetails />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/products" element={<ProductList />} />
            <Route path="/attendants" element={<AttendantList />} />
            <Route path="/Batches" element={<BatchManagement />} />
            <Route path="/orders" element={<OrderList />} />
            <Route path="/new-order" element={<NewOrder />} />
            <Route path="/transactions" element={<TransactionList />} />
            <Route path="/Trucks" element={<TruckManagement/>} />
            <Route path="/odometer-intelligence" element={<OdometerIntelligence />} />
            <Route path="/receive-transaction/:orderId" element={<ReceiveTransaction />} />
            {/* Payment routes */}
            <Route path="/payments" element={<CreditManagement />} />
            <Route path="/payments/create" element={<CreatePayment />} />
            <Route path="/payments/:id" element={<PaymentView />} />
            <Route path="/payments/:id/edit" element={<PaymentEdit />} />
            {/* Reports and Expenses */}
            <Route path="/reports" element={<Reports />} />
            <Route path="/expenses" element={
              role === 'super_admin' ? <Expenses /> : <div className="p-6"><p className="text-red-600">Access Denied. Super Admin only.</p></div>
            } />
            <Route path="/payment-proofs" element={<PaymentProofs />} />
            {/* Customer Payment routes */}
            <Route path="/my-payments" element={<CustomerPayments />} />
            {/* Hidden route: Batch Details not shown in the sidebar */}
            <Route path="batches/:batchNumber" element={<BatchDetails />} />

          </Routes>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
