import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { FaUser, FaPhone, FaUserTag, FaMapMarkerAlt } from 'react-icons/fa';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';


const Profile = () => {

const user = useSelector((state: RootState) => state.auth);
const userRole = user.data?.role || '';
// Display role as "Station Owner" in UI if role is "admin"
const displayRole = userRole === 'admin' ? 'Station Owner' : userRole;
console.log('the user role is', user);

// console.log('mzigo unaokuja ni huu hapa', user.data.data)
  const [formData, setFormData] = useState({
    username: userRole === 'customer' ? user.data?.data?.customer_name || '' : user.data?.username || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [message, setMessage] = useState('');
 
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.newPassword !== formData.confirmPassword) {
      setMessage('New passwords do not match');
      return;
    }
    
    try {
      // Get user ID and role from Redux store
      const userId = user.data.id;
      const role = user.data?.role;
      
      if (!userId || !role) {
        setMessage('Error: User ID or role not found');
        return;
      }
      
      // Create request payload
      const requestPayload: { [key: string]: any } = {
        role: role,
        id: userId,
        oldPassword: formData.currentPassword,
      };
      
      // Only add newPassword to payload if it's provided
      if (formData.newPassword && formData.newPassword.trim() !== '') {
        requestPayload.newPassword = formData.newPassword;
      }
      
      // Only add newUsername to payload if it's provided and different from current
      if (formData.username && formData.username.trim() !== '') {
        const currentUsername = role === 'customer' 
          ? user.data?.data?.customer_name 
          : user.data?.username;
          
        if (formData.username !== currentUsername) {
          requestPayload.newUsername = formData.username;
        }
      }
      
      console.log('Sending update request:', requestPayload);
      
      const response = await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/auth/update-password`, 
        requestPayload, 
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${user.token}`
          }
        }
      );

      setMessage('Profile updated successfully');
      
      // Clear password fields after successful update
      setFormData({
        ...formData,
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      
    } catch (error) {
      console.error('Error updating profile:', error);
      if (error.response && error.response.data && error.response.data.message) {
        setMessage(`Error: ${error.response.data.message}`);
      } else {
        setMessage('Error updating profile. Please try again.');
      }
    }
  };



  return (
    <div className="min-h-screen bg-gray-100 py-6 flex flex-col items-center gap-6 sm:py-12">
      {/* Profile Card */}
      <div className="w-full max-w-2xl px-4">
        <div className="bg-white rounded-3xl shadow-lg overflow-hidden">
          <div className="bg-orange-600 px-8 py-5">
            <h2 className="text-2xl font-bold text-white">Profile Information</h2>
          </div>
          
          <div className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Name Section */}
              <div className="flex items-center space-x-4">
                <div className="bg-blue-100 p-3 rounded-full">
                  <FaUser className="text-blue-600 text-xl" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">{userRole === 'customer' ? 'Name' : 'Username'}</p>
                  <p className="text-lg font-semibold text-gray-800">
                    {userRole === 'customer' ? user.data?.data?.customer_name || 'N/A' : user.data?.data?.username || user.data?.username || 'N/A'}
                  </p>
                </div>
              </div>

              {/* Only show these sections for customers */}
              {userRole === 'customer' && (
                <>
                  {/* Phone/Tin Section */}
                  <div className="flex items-center space-x-4">
                    <div className="bg-green-100 p-3 rounded-full">
                      <FaPhone className="text-green-600 text-xl" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Tin</p>
                      <p className="text-lg font-semibold text-gray-800">{user.data?.data?.customer_tin || 'N/A'}</p>
                    </div>
                  </div>

                  {/* Location Section */}
                  <div className="flex items-center space-x-4">
                    <div className="bg-yellow-100 p-3 rounded-full">
                      <FaMapMarkerAlt className="text-yellow-600 text-xl" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-500">Location</p>
                      <p className="text-lg font-semibold text-gray-800">{user.data?.data?.location || 'N/A'}</p>
                    </div>
                  </div>
                </>
              )}

              {/* Role Section - Show for all users */}
              <div className="flex items-center space-x-4">
                <div className="bg-purple-100 p-3 rounded-full">
                  <FaUserTag className="text-purple-600 text-xl" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Role</p>
                  <p className="text-lg font-semibold text-gray-800">{displayRole}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

  
      {/* Existing Password Update Form */}
      <div className="w-full max-w-2xl px-4">
        <div className="bg-white rounded-3xl shadow-lg p-8">
          <h3 className="text-xl font-semibold text-gray-800 mb-6">Update Password</h3>
          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Username Field */}
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {userRole === 'customer' ? 'Name' : 'Username'} {userRole !== 'customer' && '(Optional)'}
                </label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200"
                  placeholder={userRole === 'customer' ? "Name cannot be changed" : "Enter new username (optional)"}
                  defaultValue={userRole === 'customer' ? user.data?.data?.customer_name || '' : user.data?.username || ''}
                  readOnly={userRole === 'customer'}
                  disabled={userRole === 'customer'}
                />
              </div>

              {/* Current Password Field */}
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Current Password
                </label>
                <input
                  type="password"
                  name="currentPassword"
                  value={formData.currentPassword}
                  onChange={handleChange}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200"
                  placeholder="Enter current password"
                />
              </div>

              {/* New Password Field */}
              <div className="col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Password
                </label>
                <input
                  type="password"
                  name="newPassword"
                  value={formData.newPassword}
                  onChange={handleChange}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200"
                  placeholder="Enter new password"
                />
              </div>

              {/* Confirm Password Field */}
              <div className="col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition duration-200"
                  placeholder="Confirm new password"
                />
              </div>
            </div>

            {/* Message Display */}
            {message && (
              <div className={`text-center py-2 px-4 rounded-lg ${
                message.includes('Error') 
                  ? 'bg-red-50 text-red-600' 
                  : 'bg-green-50 text-green-600'
              }`}>
                {message}
              </div>
            )}

            {/* Submit Button */}
            <div className="col-span-2">
              <button
                type="submit"
                className="w-full bg-orange-600 text-white rounded-lg px-4 py-3 font-medium hover:bg-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 transition duration-200"
              >
                Update Profile
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Profile;