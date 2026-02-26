import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Save, X, UserCheck, UserX, Trash2, Download, Upload, FileSpreadsheet, UserPlus, Users, Edit2, Search } from 'lucide-react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store/store';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ------------------------
// AddCustomer Component
// ------------------------
interface AddCustomerProps {
  onClose?: () => void;
}

const AddCustomer: React.FC<AddCustomerProps> = ({ onClose }) => {
  const token = useSelector((state: RootState) => state.auth.token);
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    customerName: '',
    customerTin: '',
    email: '',
    location: '',
    password: '',
    confirmPassword: '',
    discountRate: '',
    mobileNumber: ''
  });
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    try {
      await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/customers`, {
        customer_name: formData.customerName,
        customer_tin: formData.customerTin,
        email: formData.email,
        location: formData.location,
        password: formData.password,
        discount_rate: formData.discountRate ? parseFloat(formData.discountRate) : 0,
        mobile_number: formData.mobileNumber || null
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (onClose) {
        onClose();
      } else {
        navigate('/dashboard/customers');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create customer');
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-gradient-to-br from-gray-50 to-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 px-6 py-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Add New Customer</h1>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-white hover:bg-white/20 transition-all duration-200 hover:scale-110"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg text-red-700 shadow-sm">
            <div className="flex items-center">
              <X className="h-5 w-5 mr-2" />
              {error}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Customer Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="customerName"
              value={formData.customerName}
              onChange={handleChange}
              maxLength={30}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400"
              placeholder="Enter customer name"
              required
            />
            <p className="text-xs text-gray-500 font-medium">
              {formData.customerName.length}/30 characters
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              TIN Number <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="customerTin"
              value={formData.customerTin}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400"
              placeholder="Enter TIN number"
              required
              pattern="[0-9]*"
              inputMode="numeric"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400"
              placeholder="customer@example.com"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Location <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400"
              placeholder="Enter location"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Discount Rate (%)
            </label>
            <input
              type="number"
              name="discountRate"
              value={formData.discountRate}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400"
              placeholder="0.00"
              step="0.01"
              min="0"
              onKeyPress={(e) => {
                if (!/[\d.]/.test(e.key)) {
                  e.preventDefault();
                }
              }}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Mobile Number <span className="text-blue-600 text-xs">(for SMS notifications)</span>
            </label>
            <input
              type="tel"
              name="mobileNumber"
              value={formData.mobileNumber}
              onChange={handleChange}
              placeholder="0712345678 or 255712345678"
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400"
            />
            <p className="text-xs text-gray-500 font-medium flex items-center">
              <span className="mr-1">📱</span>
              Used for SMS notifications when transactions are completed
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Password <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400"
              placeholder="Enter secure password"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Confirm Password <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400"
              placeholder="Confirm password"
              required
            />
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-gray-200 flex justify-end space-x-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center px-6 py-3 border-2 border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 hover:border-gray-400 transition-all duration-200 font-semibold shadow-sm hover:shadow-md"
          >
            <X className="h-4 w-4 mr-2" />
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center px-6 py-3 border border-transparent rounded-lg text-white bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 transition-all duration-200 font-semibold shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            <Save className="h-4 w-4 mr-2" />
            Save Customer
          </button>
        </div>
      </form>
    </div>
  );
};

// ------------------------
// CustomerList Component
// ------------------------
interface Customer {
  customer_id: number;
  customer_name: string;
  customer_tin: string;
  email: string;
  location: string;
  status: string;
  discount_rate: number;
  credit: number;
  reason?: string;
}

const CustomerList: React.FC = () => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const token = useSelector((state: RootState) => state.auth.token);
  const userRole = useSelector((state: RootState) => state.auth.role);
  const userData = useSelector((state: RootState) => state.auth.data);
  
  // Check if user is a customer with admin role
  // Data structure: response.data contains { token, role, id, data: customer }
  // So in Redux: state.auth.data = { token, role, id, data: customer }
  // Customer role is in: userData.data.role (customer object from backend)
  const customerData = userData?.data || userData;
  const customerRole = customerData?.role;
  const isCustomerAdmin = userRole === 'customer' && customerRole === 'admin';
  
  // Manager management state (only for customers with admin role)
  const [managers, setManagers] = useState<any[]>([]);
  const [showManagerModal, setShowManagerModal] = useState(false);
  const [editingManager, setEditingManager] = useState<any | null>(null);
  const [managerFormData, setManagerFormData] = useState({
    manager_name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: ''
  });
  const [managerSearchQuery, setManagerSearchQuery] = useState('');

  useEffect(() => {
    // Only fetch customers if user is super_admin
    if (userRole === 'super_admin') {
      fetchCustomers();
    }
    // Fetch managers only if user is a customer with admin role (NOT super_admin)
    if (isCustomerAdmin) {
      fetchManagers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchCustomers = async () => {
    // Only super_admin can fetch customers
    if (userRole !== 'super_admin') {
      return;
    }
    
    try {
      setLoading(true);
      setError('');
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/customers`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      
      // Ensure the response data is an array
      if (Array.isArray(response.data)) {
        setCustomers(response.data);
      } else {
        console.error('Expected array but got:', response.data);
        setCustomers([]);
        setError('Invalid data format received from server');
      }
      setLoading(false);
    } catch (err) {
      console.error('Error fetching customers:', err);
      setCustomers([]); // Ensure customers is always an array
      setError('Failed to fetch customers');
      setLoading(false);
    }
  };

  const handleStatusChange = async (customerId: number, newStatus: string) => {
    let reason = "";
  
    if (newStatus === "inactive") {
      reason = prompt("Please enter the reason for deactivating this customer:") || "";
      if (!reason) {
        alert("Deactivation reason is required.");
        return;
      }
    }
  
    try {
      await axios.patch(
        `${import.meta.env.VITE_ROUTE_API_URL}/customers/${customerId}/status`,
        { status: newStatus, reason },
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );
      fetchCustomers();
    } catch (err) {
      setError("Failed to update customer status");
    }
  };

  const handleDelete = async (customerId: number) => {
    if (!window.confirm('Are you sure you want to delete this customer?')) return;
    
    try {
      await axios.delete(`${import.meta.env.VITE_ROUTE_API_URL}/customers/${customerId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      fetchCustomers();
    } catch (err) {
      setError('Failed to delete customer');
    }
  };

  const handleEdit = (customer: Customer) => {
    setSelectedCustomer(customer);
    setIsEditModalOpen(true);
  };

  // Export customers to Excel (Customer Data Only)
  const handleExportToExcel = async () => {
    try {
      setError('');
      setExporting(true);
      
      // Export only customer data as requested
      const exportData = customers.map((customer) => ({
        'CUSTOMER_NAME': customer.customer_name || '',
        'TIN': customer.customer_tin || '',
        'EMAIL': customer.email || '',
        'LOCATION': customer.location || '',
        'STATUS': customer.status || 'active',
        'DISCOUNT_RATE': customer.discount_rate || 0,
        'PHONE_NUMBER': (customer as any).mobile_number || ''
      }));

      // Validate that we have data to export
      if (!exportData || exportData.length === 0) {
        setError(`No data available to export. Customers count: ${customers.length}. Please make sure you have customers in your system.`);
        return;
      }
      
      console.log('Customer export data prepared:', exportData.length, 'records');

      // Create workbook and worksheet
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(exportData);

      // Set column widths for customer data
      const columnWidths = [
        { wch: 30 }, // CUSTOMER_NAME
        { wch: 15 }, // TIN
        { wch: 25 }, // EMAIL
        { wch: 25 }, // LOCATION
        { wch: 12 }, // STATUS
        { wch: 12 }, // DISCOUNT_RATE
        { wch: 18 }  // PHONE_NUMBER
      ];
      worksheet['!cols'] = columnWidths;

      // Add worksheet to workbook
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Customers');

      // Generate Excel file and save
      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      const fileName = `customers_export_${new Date().toISOString().split('T')[0]}.xlsx`;
      
      saveAs(data, fileName);
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || 'Failed to export customer data to Excel';
      setError(errorMessage);
      console.error('Export error:', err);
    } finally {
      setExporting(false);
    }
  };

  // Import customers from Excel
  const handleImportFromExcel = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setError('');
    setImportSuccess('');

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        // Validate and process imported data
        const importedCustomers = [];
        const errors = [];

        for (let i = 0; i < jsonData.length; i++) {
          const row: any = jsonData[i];
          const rowNumber = i + 2; // Excel row number (header is row 1)

          // Validate required fields for the new format
          if (!row['CUSTOMER'] || !row['TIN']) {
            errors.push(`Row ${rowNumber}: Customer name and TIN are required`);
            continue;
          }

          // Prepare comprehensive customer data for import
          const customerData = {
            customer_name: row['CUSTOMER'].toString().trim(),
            customer_tin: row['TIN'].toString().trim(),
            email: '', // Email not in this format
            location: row['LOCATION'] ? row['LOCATION'].toString().trim() : '',
            status: row['STATUS'] ? row['STATUS'].toString().trim().toLowerCase() : 'active',
            discount_rate: row['DISCOUNT_RATE'] ? parseFloat(row['DISCOUNT_RATE'].toString()) : 0,
            reason: '', // Reason not in this format
            password: 'defaultPassword123', // Default password for imported customers
            
            // Additional transaction/order data (for future use)
            transaction_date: row['DATE'] ? row['DATE'].toString().trim() : '',
            truck_plate: row['TRUCK'] ? row['TRUCK'].toString().trim() : '',
            order_id: row['ORDER'] ? parseInt(row['ORDER'].toString()) : null,
            volume: row['LITRES'] ? parseFloat(row['LITRES'].toString()) : 0,
            rate: row['RATE'] ? parseFloat(row['RATE'].toString()) : 0,
            amount: row['AMOUNT'] ? parseFloat(row['AMOUNT'].toString()) : 0,
            payment_amount: row['PAYMENT'] ? parseFloat(row['PAYMENT'].toString()) : 0,
            balance: row['BALANCE'] ? parseFloat(row['BALANCE'].toString()) : 0,
            batch_number: row['BATCH_NUMBER'] ? row['BATCH_NUMBER'].toString().trim() : '',
            product_name: row['PRODUCT'] ? row['PRODUCT'].toString().trim() : ''
          };

          importedCustomers.push(customerData);
        }

        if (errors.length > 0) {
          setError(`Import errors:\n${errors.join('\n')}`);
          setImporting(false);
          return;
        }

        // Import customers to database
        let successCount = 0;
        let failCount = 0;
        const importErrors = [];

        for (const customer of importedCustomers) {
          try {
            await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/customers`, customer, {
              headers: { Authorization: `Bearer ${token}` }
            });
            successCount++;
          } catch (err: any) {
            failCount++;
            const errorMsg = err.response?.data?.message || 'Unknown error';
            importErrors.push(`${customer.customer_name} (${customer.customer_tin}): ${errorMsg}`);
          }
        }

        // Show results
        let resultMessage = `Import completed: ${successCount} successful`;
        if (failCount > 0) {
          resultMessage += `, ${failCount} failed`;
          if (importErrors.length > 0) {
            setError(`Some imports failed:\n${importErrors.slice(0, 5).join('\n')}${importErrors.length > 5 ? '\n...' : ''}`);
          }
        }
        
        setImportSuccess(resultMessage);
        fetchCustomers(); // Refresh the customer list
        
      } catch (err) {
        setError('Failed to process Excel file. Please check the format.');
        console.error('Import error:', err);
      } finally {
        setImporting(false);
        // Reset file input
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };

    reader.readAsArrayBuffer(file);
  };

  // Download Excel template
  const handleDownloadTemplate = () => {
    try {
      const templateData = [
        {
          'DATE': '16.08.2025',
          'TRUCK': 'T545DFK',
          'ORDER': '35247',
          'LITRES': 150,
          'RATE': 2777,
          'AMOUNT': 416550,
          'PAYMENT': 0,
          'BALANCE': 416550,
          'CUSTOMER': 'RISSINSM LOGIST',
          'TIN': '101-234-567',
          'LOCATION': 'Dar es Salaam',
          'BATCH_NUMBER': 'BTH001',
          'PRODUCT': 'Diesel',
          'STATUS': 'completed',
          'DISCOUNT_RATE': 5.0
        },
        {
          'DATE': '16.08.2025',
          'TRUCK': 'T606DMB',
          'ORDER': '35267',
          'LITRES': 150,
          'RATE': 2777,
          'AMOUNT': 416550,
          'PAYMENT': 0,
          'BALANCE': 833100,
          'CUSTOMER': 'TANZANIA PETROLEUM CORPORATION',
          'TIN': '102-345-678',
          'LOCATION': 'Dar es Salaam',
          'BATCH_NUMBER': 'BTH002',
          'PRODUCT': 'Diesel',
          'STATUS': 'completed',
          'DISCOUNT_RATE': 7.5
        },
        {
          'DATE': '16.08.2025',
          'TRUCK': 'T601DMB',
          'ORDER': '35661',
          'LITRES': 150,
          'RATE': 2777,
          'AMOUNT': 416550,
          'PAYMENT': 0,
          'BALANCE': 1249650,
          'CUSTOMER': 'KILIMANJARO CONSTRUCTION LIMITED',
          'TIN': '103-456-789',
          'LOCATION': 'Moshi, Kilimanjaro',
          'BATCH_NUMBER': 'BTH003',
          'PRODUCT': 'Diesel',
          'STATUS': 'completed',
          'DISCOUNT_RATE': 3.0
        },
        {
          'DATE': '16.08.2025',
          'TRUCK': 'T535DFK',
          'ORDER': '35663',
          'LITRES': 129,
          'RATE': 2777,
          'AMOUNT': 358233,
          'PAYMENT': 0,
          'BALANCE': 1607883,
          'CUSTOMER': 'DODOMA TRANSPORT COMPANY',
          'TIN': '104-567-890',
          'LOCATION': 'Dodoma',
          'BATCH_NUMBER': 'BTH004',
          'PRODUCT': 'Diesel',
          'STATUS': 'pending',
          'DISCOUNT_RATE': 0.0
        },
        {
          'DATE': '16.08.2025',
          'TRUCK': 'T530DFK',
          'ORDER': '35664',
          'LITRES': 154,
          'RATE': 2777,
          'AMOUNT': 427658,
          'PAYMENT': 0,
          'BALANCE': 2035541,
          'CUSTOMER': 'MBEYA MINING OPERATIONS',
          'TIN': '105-678-901',
          'LOCATION': 'Mbeya',
          'BATCH_NUMBER': 'BTH005',
          'PRODUCT': 'Diesel',
          'STATUS': 'completed',
          'DISCOUNT_RATE': 12.0
        }
      ];

      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.json_to_sheet(templateData);

      // Set column widths to match your table format
      const columnWidths = [
        { wch: 12 }, // DATE
        { wch: 12 }, // TRUCK
        { wch: 10 }, // ORDER
        { wch: 10 }, // LITRES
        { wch: 12 }, // RATE
        { wch: 12 }, // AMOUNT
        { wch: 12 }, // PAYMENT
        { wch: 12 }, // BALANCE
        { wch: 30 }, // CUSTOMER
        { wch: 15 }, // TIN
        { wch: 20 }, // LOCATION
        { wch: 15 }, // BATCH_NUMBER
        { wch: 15 }, // PRODUCT
        { wch: 12 }, // STATUS
        { wch: 12 }  // DISCOUNT_RATE
      ];
      worksheet['!cols'] = columnWidths;

      XLSX.utils.book_append_sheet(workbook, worksheet, 'Customer Template');

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      
      saveAs(data, 'customer_import_template.xlsx');
    } catch (err) {
      setError('Failed to download template');
      console.error('Template download error:', err);
    }
  };

  // Fetch managers (only for customers with admin role)
  const fetchManagers = async () => {
    if (!isCustomerAdmin) {
      return;
    }
    
    try {
      const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/managers`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      setManagers(response.data || []);
    } catch (err: any) {
      console.error('Error fetching managers:', err);
      const errorMessage = err.response?.data?.message || 'Failed to fetch managers';
      // Only show error if it's not a permission issue (403)
      if (err.response?.status !== 403) {
        setError(errorMessage);
      }
      setManagers([]);
    }
  };

  // Manager form handlers
  const handleManagerInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setManagerFormData({
      ...managerFormData,
      [name]: value
    });
  };

  const handleManagerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError('');
      if (managerFormData.password !== managerFormData.confirmPassword) {
        setError('Passwords do not match');
        return;
      }

      if (editingManager) {
        await axios.patch(`${import.meta.env.VITE_ROUTE_API_URL}/managers/${editingManager.manager_id}`,
          {
            manager_name: managerFormData.manager_name,
            email: managerFormData.email,
            phone: managerFormData.phone,
            password: managerFormData.password || undefined
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } else {
        await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/managers`,
          {
            manager_name: managerFormData.manager_name,
            email: managerFormData.email,
            phone: managerFormData.phone,
            password: managerFormData.password
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      }
      setShowManagerModal(false);
      setEditingManager(null);
      setManagerFormData({ manager_name: '', email: '', phone: '', password: '', confirmPassword: '' });
      fetchManagers();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save manager');
    }
  };

  const handleManagerEdit = (manager: any) => {
    setEditingManager(manager);
    setManagerFormData({
      manager_name: manager.manager_name,
      email: manager.email || '',
      phone: manager.phone || '',
      password: '',
      confirmPassword: ''
    });
    setShowManagerModal(true);
  };

  const handleManagerDelete = async (managerId: number) => {
    if (!window.confirm('Are you sure you want to delete this manager?')) return;
    try {
      await axios.delete(`${import.meta.env.VITE_ROUTE_API_URL}/managers/${managerId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchManagers();
    } catch (err) {
      setError('Failed to delete manager');
    }
  };

  const openManagerModal = () => {
    setEditingManager(null);
    setManagerFormData({ manager_name: '', email: '', phone: '', password: '', confirmPassword: '' });
    setShowManagerModal(true);
  };

  // Filter managers based on search query
  const filteredManagers = managers.filter((manager) => {
    if (!managerSearchQuery.trim()) return true;
    const searchLower = managerSearchQuery.toLowerCase().trim();
    return manager.manager_name.toLowerCase().includes(searchLower) ||
           (manager.email && manager.email.toLowerCase().includes(searchLower)) ||
           (manager.phone && manager.phone.includes(managerSearchQuery.trim()));
  });

  // Only show loading/error for customer list (super_admin only)
  // For customers with admin role, they only see manager management, so don't block on customer list errors
  if (userRole === 'super_admin' && loading) {
    return <div className="flex justify-center items-center h-64">Loading...</div>;
  }
  
  // Only show error if it's related to customer list (super_admin) or if there's no manager section
  if (error && userRole === 'super_admin' && !isCustomerAdmin) {
    return <div className="text-gray-800 text-center">{error}</div>;
  }

  return (
    <div className="space-y-4 lg:space-y-6 p-2 lg:p-4">
      {/* Customer List Section - Only for super_admin */}
      {userRole === 'super_admin' && (
        <>
          <div className="flex flex-col lg:flex-row lg:justify-between lg:items-center mb-4 lg:mb-6 space-y-4 lg:space-y-0 mt-4">
            <h1 className="text-xl lg:text-2xl font-bold text-gray-800">All Customers</h1>
            
            <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3">
              {/* Download Template Button */}
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center justify-center px-3 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-sm text-sm"
                title="Download Excel template"
              >
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Template
              </button>

              {/* Import Button */}
              <div className="relative">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImportFromExcel}
                  accept=".xlsx,.xls"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={importing}
                  className="inline-flex items-center justify-center px-3 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-50 text-sm"
                  title="Import customers from Excel"
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {importing ? 'Importing...' : 'Import'}
                </button>
              </div>

              {/* Export Button */}
              <button
                type="button"
                onClick={handleExportToExcel}
                disabled={exporting}
                className="inline-flex items-center justify-center px-3 py-2 border border-gray-300 rounded-md text-gray-700 bg-white hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                title="Export customers to Excel"
              >
                <Download className="h-4 w-4 mr-2" />
                {exporting ? 'Exporting...' : 'Export'}
              </button>

              {/* Add New Customer Button */}
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-md text-white bg-red-600 hover:bg-black transition-colors shadow text-sm"
              >
                Add New Customer
              </button>
            </div>
          </div>

      {/* Success Message */}
      {importSuccess && (
        <div className="bg-gray-100 border border-gray-300 text-gray-800 px-4 py-3 rounded relative">
          <span className="block sm:inline">{importSuccess}</span>
          <button
            onClick={() => setImportSuccess('')}
            className="absolute top-0 bottom-0 right-0 px-4 py-3"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="bg-gray-100 border border-gray-300 text-gray-800 px-4 py-3 rounded relative">
          <span className="block sm:inline whitespace-pre-line">{error}</span>
          <button
            onClick={() => setError('')}
            className="absolute top-0 bottom-0 right-0 px-4 py-3"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Customers Table */}
      <div className="bg-white shadow-md rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-2 lg:px-4 py-3 text-left text-xs lg:text-sm font-medium text-gray-500 uppercase tracking-wider">
                Customer Name
              </th>
              <th className="px-2 lg:px-4 py-3 text-left text-xs lg:text-sm font-medium text-gray-500 uppercase tracking-wider">
                TIN
              </th>
              <th className="px-2 lg:px-4 py-3 text-left text-xs lg:text-sm font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">
                Email
              </th>
              <th className="px-2 lg:px-4 py-3 text-left text-xs lg:text-sm font-medium text-gray-500 uppercase tracking-wider hidden md:table-cell">
                Location
              </th>
              <th className="px-2 lg:px-4 py-3 text-left text-xs lg:text-sm font-medium text-gray-500 uppercase tracking-wider hidden lg:table-cell">
                Discount
              </th>
              <th className="px-2 lg:px-4 py-3 text-left text-xs lg:text-sm font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                Phone Number
              </th>
              <th className="px-2 lg:px-4 py-3 text-left text-xs lg:text-sm font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-2 lg:px-4 py-3 text-left text-xs lg:text-sm font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {Array.isArray(customers) && customers.length > 0 ? customers.map((customer) => (
              <tr key={customer.customer_id}>
                <td className="px-2 lg:px-4 py-3 whitespace-nowrap">
                  <div className="text-xs lg:text-sm font-medium text-gray-900 max-w-xs truncate">
                    {customer.customer_name}
                  </div>
                </td>
                <td className="px-2 lg:px-4 py-3 whitespace-nowrap">
                  <div className="text-xs lg:text-sm text-gray-500">{customer.customer_tin}</div>
                </td>
                <td className="px-2 lg:px-4 py-3 whitespace-nowrap hidden sm:table-cell">
                  <div className="text-xs lg:text-sm text-gray-500">{customer.email || '-'}</div>
                </td>
                <td className="px-2 lg:px-4 py-3 whitespace-nowrap hidden md:table-cell">
                  <div className="text-xs lg:text-sm text-gray-500 max-w-xs truncate">{customer.location}</div>
                </td>
                <td className="px-2 lg:px-4 py-3 whitespace-nowrap hidden lg:table-cell">
                  <div className="text-xs lg:text-sm text-gray-500">
                    {Number(customer.discount_rate).toFixed(2)}
                  </div>
                </td>
                <td className="px-2 lg:px-4 py-3 whitespace-nowrap hidden xl:table-cell">
                  <div className="text-xs lg:text-sm text-gray-500">
                    {(customer as any).mobile_number || '-'}
                  </div>
                </td>
                <td className="px-2 lg:px-4 py-3 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                    customer.status === 'active' 
                      ? 'bg-gray-100 text-gray-800' 
                      : 'bg-gray-200 text-gray-600'
                  }`}>
                    {customer.status}
                  </span>
                </td>
                <td className="px-2 lg:px-4 py-3 whitespace-nowrap text-xs lg:text-sm font-medium">
                  <div className="flex space-x-1 lg:space-x-2">
                    <button
                      onClick={() => navigate(`/dashboard/customers/${customer.customer_id}`)}
                      className="text-blue-600 hover:text-blue-700 transition-colors p-1 rounded hover:bg-blue-50"
                      title="View customer details"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                    </button>
                    <button
                      onClick={() => handleEdit(customer)}
                      className="text-black hover:text-gray-700 transition-colors p-1 rounded hover:bg-gray-100"
                      title="Edit customer"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                    </button>
                    {customer.status === 'active' ? (
                      <button
                        onClick={() => handleStatusChange(customer.customer_id, 'inactive')}
                        className="text-black hover:text-gray-700 transition-colors p-1 rounded hover:bg-gray-100"
                        title="Deactivate customer"
                      >
                        <UserX className="h-5 w-5" />
                      </button>
                    ) : (
                      <button
                        onClick={() => handleStatusChange(customer.customer_id, 'active')}
                        className="text-black hover:text-gray-700 transition-colors p-1 rounded hover:bg-gray-100"
                        title="Activate customer"
                      >
                        <UserCheck className="h-5 w-5" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(customer.customer_id)}
                      className="text-gray-600 hover:text-black transition-colors p-1 rounded hover:bg-gray-100"
                      title="Delete customer"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                  {Array.isArray(customers) && customers.length === 0 ? 
                    'No customers found' : 
                    'Loading customers...'
                  }
                </td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
        </>

      )}

      {/* Manager Management Section - Only for customers with admin role */}
      {isCustomerAdmin && (
        <div className="mt-8">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-bold text-gray-900 flex items-center">
              <Users className="h-5 w-5 mr-2 text-blue-600" />
              Manager Management
            </h2>
            <button
              onClick={openManagerModal}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              <UserPlus className="h-5 w-5 mr-2" />
              Add New Manager
            </button>
          </div>

          {/* Manager Search Bar */}
          <div className="mb-4">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-gray-400" />
              </div>
              <input
                type="text"
                placeholder="Search managers by name, email or phone..."
                value={managerSearchQuery}
                onChange={(e) => setManagerSearchQuery(e.target.value)}
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              />
            </div>
          </div>

          <div className="bg-white shadow-lg rounded-lg overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Manager Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Phone
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredManagers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                      {managerSearchQuery ? `No managers found matching "${managerSearchQuery}"` : 'No managers found. Add your first manager!'}
                    </td>
                  </tr>
                ) : (
                  filteredManagers.map((manager) => (
                    <tr key={manager.manager_id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {manager.manager_name}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-600">
                          {manager.email || 'N/A'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-600">
                          {manager.phone || 'N/A'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          manager.status === 'active' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {manager.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-3">
                          <button
                            onClick={() => handleManagerEdit(manager)}
                            className="text-blue-600 hover:text-blue-800"
                          >
                            <Edit2 className="h-5 w-5" />
                          </button>
                          <button
                            onClick={() => handleManagerDelete(manager.manager_id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal for Adding a New Customer - Only for super_admin */}
      {userRole === 'super_admin' && (
        <>
      {/* Modal for Adding a New Customer */}
      {isModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center z-50">
          <div
            className="absolute inset-0 bg-black opacity-50"
            onClick={() => setIsModalOpen(false)}
          ></div>
          <div className="relative bg-white rounded-lg shadow-lg w-full max-w-2xl mx-auto p-6 z-10">
            <AddCustomer onClose={() => {
              setIsModalOpen(false);
              fetchCustomers();
            }} />
          </div>
        </div>
      )}

      {/* Modal for Editing a Customer */}
      {isEditModalOpen && selectedCustomer && (
        <div className="fixed inset-0 flex items-center justify-center z-50">
          <div
            className="absolute inset-0 bg-black opacity-50"
            onClick={() => setIsEditModalOpen(false)}
          ></div>
          <div className="relative bg-white rounded-lg shadow-lg w-full max-w-2xl mx-auto p-6 z-10">
            <EditCustomer 
              customer={selectedCustomer} 
              onClose={() => {
                setIsEditModalOpen(false);
                fetchCustomers();
              }} 
            />
          </div>
        </div>
      )}
        </>
      )}

      {/* Manager Modal */}
      {showManagerModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
            {/* Header with gradient */}
            <div className="bg-gradient-to-r from-primary-600 to-primary-700 px-6 py-5 flex justify-between items-center">
              <div className="flex items-center space-x-3">
                <div className="bg-white/20 p-2 rounded-lg">
                  <Users className="h-5 w-5 text-white" />
                </div>
                <h3 className="text-xl font-bold text-white">
                  {editingManager ? 'Edit Manager' : 'Add New Manager'}
                </h3>
              </div>
              <button
                onClick={() => {
                  setShowManagerModal(false);
                  setEditingManager(null);
                  setManagerFormData({ manager_name: '', email: '', phone: '', password: '', confirmPassword: '' });
                }}
                className="text-white/80 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-white/20"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
                {error}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleManagerSubmit} className="px-6 py-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Manager Name */}
                <div className="md:col-span-2">
                  <label htmlFor="manager_name" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Manager Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="manager_name"
                    id="manager_name"
                    value={managerFormData.manager_name}
                    onChange={handleManagerInputChange}
                    placeholder="Enter full name"
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all placeholder-gray-400 text-gray-900 text-sm"
                    required
                  />
                </div>

                {/* Email */}
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    id="email"
                    value={managerFormData.email}
                    onChange={handleManagerInputChange}
                    placeholder="manager@example.com"
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all placeholder-gray-400 text-gray-900 text-sm"
                    required
                  />
                </div>

                {/* Phone */}
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    id="phone"
                    value={managerFormData.phone}
                    onChange={handleManagerInputChange}
                    placeholder="+255 123 456 789"
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all placeholder-gray-400 text-gray-900 text-sm"
                  />
                </div>

                {/* Password */}
                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Password {editingManager && <span className="text-gray-500 font-normal text-xs">(leave blank to keep current)</span>}
                    {!editingManager && <span className="text-red-500">*</span>}
                  </label>
                  <input
                    type="password"
                    name="password"
                    id="password"
                    value={managerFormData.password}
                    onChange={handleManagerInputChange}
                    placeholder={editingManager ? "Enter new password (optional)" : "Enter secure password"}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all placeholder-gray-400 text-gray-900 text-sm"
                    required={!editingManager}
                  />
                </div>

                {/* Confirm Password */}
                {!editingManager && (
                  <div>
                    <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-1.5">
                      Confirm Password <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="password"
                      name="confirmPassword"
                      id="confirmPassword"
                      value={managerFormData.confirmPassword}
                      onChange={handleManagerInputChange}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all placeholder-gray-400 text-gray-900 text-sm"
                      required
                    />
                  </div>
                )}
              </div>

              {/* Form Actions */}
              <div className="mt-6 pt-4 border-t border-gray-200 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowManagerModal(false);
                    setEditingManager(null);
                    setManagerFormData({ manager_name: '', email: '', phone: '', password: '', confirmPassword: '' });
                  }}
                  className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 transition-all shadow-sm hover:shadow-md flex items-center"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {editingManager ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// ------------------------
// EditCustomer Component
// ------------------------
interface EditCustomerProps {
  customer: Customer;
  onClose: () => void;
}

const EditCustomer: React.FC<EditCustomerProps> = ({ customer, onClose }) => {
  const token = useSelector((state: RootState) => state.auth.token);
  const [formData, setFormData] = useState({
    customerName: customer.customer_name,
    customerTin: customer.customer_tin,
    email: customer.email || '',
    location: customer.location,
    discountRate: Number(customer.discount_rate).toFixed(2),
    mobileNumber: (customer as any).mobile_number || ''
  });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      await axios.patch(`${import.meta.env.VITE_ROUTE_API_URL}/customers/${customer.customer_id}`, {
        customer_name: formData.customerName,
        customer_tin: formData.customerTin,
        email: formData.email,
        location: formData.location,
        discount_rate: Number(parseFloat(formData.discountRate).toFixed(2)),
        mobile_number: formData.mobileNumber || null
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update customer');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-gradient-to-br from-gray-50 to-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 px-6 py-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-white">Edit Customer</h1>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-lg text-white hover:bg-white/20 transition-all duration-200 hover:scale-110"
          disabled={isSubmitting}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-8">
        {error && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-lg text-red-700 shadow-sm">
            <div className="flex items-center">
              <X className="h-5 w-5 mr-2" />
              {error}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Customer Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="customerName"
              value={formData.customerName}
              onChange={handleChange}
              maxLength={30}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder="Enter customer name"
              required
              disabled={isSubmitting}
            />
            <p className="text-xs text-gray-500 font-medium">
              {formData.customerName.length}/30 characters
            </p>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              TIN Number <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              name="customerTin"
              value={formData.customerTin}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder="Enter TIN number"
              required
              pattern="[0-9]*"
              inputMode="numeric"
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Email Address <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder="customer@example.com"
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Location <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="location"
              value={formData.location}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder="Enter location"
              required
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Discount Rate (%)
            </label>
            <input
              type="number"
              name="discountRate"
              value={formData.discountRate}
              onChange={handleChange}
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder="0.00"
              step="0.01"
              min="0"
              onKeyPress={(e) => {
                if (!/[\d.]/.test(e.key)) {
                  e.preventDefault();
                }
              }}
              disabled={isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Mobile Number <span className="text-blue-600 text-xs">(for SMS notifications)</span>
            </label>
            <input
              type="tel"
              name="mobileNumber"
              value={formData.mobileNumber}
              onChange={handleChange}
              placeholder="0712345678 or 255712345678"
              className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 transition-all duration-200 bg-white text-gray-900 placeholder-gray-400 disabled:bg-gray-100 disabled:cursor-not-allowed"
              disabled={isSubmitting}
            />
            <p className="text-xs text-gray-500 font-medium flex items-center">
              <span className="mr-1">📱</span>
              Used for SMS notifications when transactions are completed
            </p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-gray-200 flex justify-end space-x-4">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center px-6 py-3 border-2 border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 hover:border-gray-400 transition-all duration-200 font-semibold shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isSubmitting}
          >
            <X className="h-4 w-4 mr-2" />
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center px-6 py-3 border border-transparent rounded-lg text-white bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 transition-all duration-200 font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Updating...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Update Customer
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CustomerList;
