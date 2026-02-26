import axios from 'axios';

export const migrateOrdersToTransactions = async (token: string): Promise<void> => {
  try {
    console.log('🔄 Starting migration of processed orders to transactions table...');
    
    // Fetch all processed orders
    const ordersResponse = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/orders`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    const processedOrders = ordersResponse.data.filter((order: any) => 
      order.order_status === 'completed' || order.order_status === 'processed'
    );
    
    console.log(`📦 Found ${processedOrders.length} processed orders to migrate`);
    
    let successCount = 0;
    let skipCount = 0;
    
    for (const order of processedOrders) {
      try {
        // Check if transaction already exists for this order
        const existingTransaction = await axios.get(
          `${import.meta.env.VITE_ROUTE_API_URL}/transactions?order_id=${order.order_id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        
        if (existingTransaction.data && existingTransaction.data.length > 0) {
          console.log(`⏭️  Skipping order #${order.order_id} - already has transaction`);
          skipCount++;
          continue;
        }
        
        // Create transaction record from order
        const transactionRecord = {
          transaction_id: order.order_id, // Use order_id as transaction_id
          customer_id: order.customer_id,
          customer_name: order.customer_name || 'Unknown Customer',
          order_id: order.order_id,
          batch_number: order.batch_number || `BTH${order.order_id.toString().padStart(3, '0')}`,
          amount: Number(order.total_amount || order.final_amount || 0),
          volume: Number(order.volume || 0),
          price: Number(order.price || 0),
          transaction_date: order.order_date || new Date().toISOString(),
          receipt_code: order.receipt_code || `TZ${order.order_id}`,
          pump_id: order.pump_id || 'PUMP01',
          order_status: order.order_status || 'completed'
        };
        
        // Insert into transactions table
        await axios.post(`${import.meta.env.VITE_ROUTE_API_URL}/transactions`, transactionRecord, {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        
        console.log(`✅ Migrated order #${order.order_id} to transaction`);
        successCount++;
        
      } catch (error: any) {
        console.error(`❌ Failed to migrate order #${order.order_id}:`, 
          error.response?.data || error.message);
      }
    }
    
    console.log(`🎉 Migration completed! ${successCount} orders migrated, ${skipCount} skipped`);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  }
};

// Simple function to check transaction table status
export const checkTransactionStatus = async (token: string) => {
  try {
    const response = await axios.get(`${import.meta.env.VITE_ROUTE_API_URL}/transactions`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    console.log(`📊 Current transactions in database: ${response.data.length}`);
    return response.data.length;
  } catch (error) {
    console.error('❌ Failed to check transaction status:', error);
    return 0;
  }
};