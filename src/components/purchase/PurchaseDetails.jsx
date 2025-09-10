import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { Search } from 'lucide-react';
import PaymentSummary from './PaymentSummary';

const PurchaseDetails = () => {
  const [data, setData] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);

  const search = new URLSearchParams(useLocation().search);
  const purchaseno = search.get("purchaseNo");

  const navigate = useNavigate();

  useEffect(() => {
    if (!purchaseno) return;

    const getData = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from('purchase')
        .select('*, inventory(*)')
        .ilike('purchaseno', purchaseno)
        .limit(1)
        .single();

      if (error) {
        setError(error.message);
      } else {
        setData(data);
        setEditData(JSON.parse(JSON.stringify(data)));
      }
      setLoading(false);
    };
    getData();
  }, [purchaseno]);

  useEffect(() => {
    const getGoldPrice = async () => {
      const { error } = await supabase
        .from('goldprice')
        .select('*')
        .order('dateupdated', { ascending: false })
        .limit(1)
        .single();

      if (error) setError(error.message);
    };

    getGoldPrice();
  }, []);

  const handleEditToggle = () => {
    if (isEditMode) {
      setEditData(JSON.parse(JSON.stringify(data)));
    }
    setIsEditMode(!isEditMode);
  };

  // Updated Cancel Purchase function with item usage check
  const handleCancelPurchase = async () => {
    const confirmed = window.confirm('Are you sure you want to cancel this purchase?');
    if (!confirmed) return;

    setLoading(true);

    try {
      const { purchaseno, inventory } = data;

      // Step 1: Update the purchase status to cancelled
      const { error: cancelError } = await supabase
        .from('purchase')
        .update({ status: 'cancelled' })
        .eq('purchaseno', purchaseno);

      if (cancelError) {
        setError(cancelError.message);
        setLoading(false);
        return;
      }

      // Step 2: Check if item is used elsewhere
      const isItemUsed = await checkItemUsage(inventory.itemid, purchaseno);
      
      let inventoryStatus = inventory.status; // Keep current status by default
      
      if (!isItemUsed) {
        // Item is not used elsewhere, change status to available
        inventoryStatus = 'available';
        
        const { error: updateInventoryError } = await supabase
          .from('inventory')
          .update({ status: inventoryStatus })
          .eq('itemid', inventory.itemid);

        if (updateInventoryError) {
          setError(updateInventoryError.message);
          setLoading(false);
          return;
        }
      }

      // Step 3: Refresh purchase data
      const { data: updatedData, error: refreshError } = await supabase
        .from('purchase')
        .select('*, inventory(*)')
        .eq('purchaseno', purchaseno)
        .single();

      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        
        const statusMessage = isItemUsed 
          ? 'Purchase has been cancelled. Item status remains unchanged as it is used elsewhere.'
          : 'Purchase has been cancelled and item is now available.';
        
        window.alert(statusMessage);

        navigate('/purchase/purchaseListing');
        return;
      }

    } catch (error) {
      setError(error.message);
      window.alert(`Error cancelling purchase: ${error.message}`);
    }

    setLoading(false);
  };

  // Helper function to check if itemid is used in other tables (for purchase)
  const checkItemUsage = async (itemid, currentPurchaseNo) => {
    try {
      // Check in purchase table (excluding current purchase and cancelled status)
      const { data: purchaseData, error: purchaseError } = await supabase
        .from('purchase')
        .select('itemid, purchaseno, status')
        .eq('itemid', itemid)
        .neq('purchaseno', currentPurchaseNo)
        .neq('status', 'cancelled');

      if (purchaseError) throw purchaseError;

      // Check in transaction table (exclude cancelled status)
      const { data: transactionData, error: transactionError } = await supabase
        .from('transaction')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');

      if (transactionError) throw transactionError;

      // Check in booking table (exclude cancelled status)
      const { data: bookingData, error: bookingError } = await supabase
        .from('booking')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');

      if (bookingError) throw bookingError;

      // Check in installments table (exclude cancelled status)
      const { data: installmentData, error: installmentError } = await supabase
        .from('installments')
        .select('itemid, status')
        .eq('itemid', itemid)
        .neq('status', 'cancelled');

      if (installmentError) throw installmentError;

      // Return true if item is used in any other table/purchase (excluding cancelled)
      return (
        (purchaseData && purchaseData.length > 0) ||
        (transactionData && transactionData.length > 0) ||
        (bookingData && bookingData.length > 0) ||
        (installmentData && installmentData.length > 0)
      );
    } catch (error) {
      console.error('Error checking item usage:', error);
      throw error;
    }
  };

  // Updated Save function with item change logic
  const handleSave = async () => {
    const {
      customername,
      phoneno,
      icno,
      inventory,
      purchaseno
    } = editData;

    if (!customername || !phoneno || !icno || !inventory?.itemid) {
      window.alert("Please fill in all required fields including item selection.");
      return;
    }

    setLoading(true);

    try {
      // Check if the item has changed
      const previousItemId = data.inventory.itemid;
      const newItemId = inventory.itemid;
      const itemHasChanged = previousItemId !== newItemId;

      // Step 1: Handle previous item status if item changed
      if (itemHasChanged) {
        // Check if previous item is used elsewhere
        const isPreviousItemUsed = await checkItemUsage(previousItemId, purchaseno);
        
        if (!isPreviousItemUsed) {
          // Previous item is not used elsewhere, change status to available
          const { error: updatePreviousItemError } = await supabase
            .from('inventory')
            .update({ status: 'available' })
            .eq('itemid', previousItemId);

          if (updatePreviousItemError) {
            setError(updatePreviousItemError.message);
            setLoading(false);
            return;
          }
        }

        // Step 2: Handle new item status
        const isNewItemUsed = await checkItemUsage(newItemId, purchaseno);
        
        if (!isNewItemUsed) {
          // New item is not used elsewhere, change status to reserved
          const { error: updateNewItemError } = await supabase
            .from('inventory')
            .update({ status: 'reserved' })
            .eq('itemid', newItemId);

          if (updateNewItemError) {
            setError(updateNewItemError.message);
            setLoading(false);
            return;
          }
        }
      }

      // Step 3: Update the purchase record
      const { error: purchaseError } = await supabase
        .from('purchase')
        .update({
          customername,
          phoneno,
          icno,
          itemid: inventory.itemid
        })
        .eq('purchaseno', purchaseno);

      if (purchaseError) {
        setError(purchaseError.message);
        setLoading(false);
        return;
      }

      // Step 4: Refresh purchase data
      const { data: updatedData, error: refreshError } = await supabase
        .from('purchase')
        .select('*, inventory(*)')
        .eq('purchaseno', purchaseno)
        .single();

      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData(JSON.parse(JSON.stringify(updatedData)));
        setIsEditMode(false);
        
        // Show appropriate success message
        if (itemHasChanged) {
          window.alert('Purchase updated successfully. Item statuses have been updated accordingly.');
        } else {
          window.alert('Purchase updated successfully.');
        }
      }

    } catch (error) {
      setError(error.message);
      window.alert(`Error updating purchase: ${error.message}`);
    }

    setLoading(false);
    window.location.reload();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name in editData.inventory) {
      setEditData(prev => ({
        ...prev,
        inventory: { ...prev.inventory, [name]: value }
      }));
    } else {
      setEditData(prev => ({ ...prev, [name]: value }));
    }
  };

  const handleSearchClick = () => {
    window.open(
      '/inventory/itemPopup',
      'SearchPopup',
      'width=1100,height=600,resizable=yes,scrollbars=yes'
    );
  };

  useEffect(() => {
    const handleMessage = async (event) => {
      if (event.data?.selectedItem && isEditMode) {

        const { data: inventoryData, error } = await supabase
          .from('inventory')
          .select('*')
          .eq('itemid', event.data.selectedItem)
          .single();

        if (error) {
          setError(error.message);
          return;
        }

        setEditData(prev => ({
          ...prev,
          itemid: event.data.selectedItem,
          inventory: inventoryData
        }));
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isEditMode]);

  if (error) window.alert(`Error: ${error}`);
  if (loading) return <div className='text-gray-600 text-sm p-6'>Loading...</div>;
  if (!data) return <div className='text-gray-600 text-sm p-6'>Loading purchase details</div>;

  const formData = isEditMode ? editData : data;

  return (
    <div className='px-4 py-2'>
      <div className='flex items-center justify-between mb-4'>
        <h1 className='text-2xl font-semibold text-gray-700'>Purchase Details</h1>
        <div className='text-5xl font-bold text-red-500'>{formData.purchaseno}</div>
      </div>

      <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
        <h1 className='font-semibold'>Purchase Information</h1>
        <div className='space-x-2'>
          {isEditMode && formData.status?.toLowerCase() === 'open' && (
            <button
              onClick={handleCancelPurchase}
              disabled={loading}
              className='bg-red-600 hover:bg-red-800 text-white px-4 py-1 rounded text-sm duration-100'
            >
              {loading ? 'Cancelling...' : 'Cancel Purchase'}
            </button>
          )}
          <button
            onClick={handleEditToggle}
            className={`px-4 py-1 rounded text-sm text-white bg-gray-800 duration hover:bg-gray-900 duration-100 ${
              formData.status?.toLowerCase() !== 'open'
                ? 'opacity-50 cursor-not-allowed'
                : ''
            }`}
            disabled={formData.status?.toLowerCase() !== 'open'}
          >
            {isEditMode ? 'Cancel' : 'Settings'}
          </button>
          {isEditMode && (
            <button
              onClick={handleSave}
              disabled={loading}
              className='bg-gray-800 text-white px-4 py-1 rounded text-sm duration-100 hover:bg-gray-900'
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>

      <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-4 text-[13.5px]'>
        <div className='grid grid-cols-2 gap-x-6 gap-y-2'>
          <div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Name</label>
              <input 
                type='text'
                name='customername'
                value={formData.customername}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                maxLength={50}
                className={isEditMode ? "border border-gray-300 px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"}
              />
            </div>

            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>IC No</label>
              <input 
                type='text'
                name='icno'
                value={formData.icno || ''}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                maxLength={20}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"}
              />
            </div>


            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Tel. No</label>
              <input 
                type='text'
                name='phoneno'
                value={formData.phoneno}
                onChange={(e) => handleInputChange(e)}
                readOnly={!isEditMode}
                maxLength={15}
                className={isEditMode ? "border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase" : "border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"}
              />
            </div>

          </div>

          <div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Purchase No</label>
              <input 
                type='text'
                name='purchaseno'
                value={formData.purchaseno}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Timestamp</label>
              <input 
                type='text'
                name='date'
                value={formData.date
                        ? new Date(formData.date)
                            .toLocaleString('en-GB', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: false
                            })
                            .replace(',', '')
                        : '-'}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
            <div className='mb-3'>
              <label className='block text-gray-600 mb-1'>Created By</label>
              <input 
                type='text'
                name='employeecreated'
                value={formData.employeecreated}
                readOnly
                className="border border-gray-300 px-3 py-2 w-full focus:outline-none bg-gray-50 uppercase rounded"
              />
            </div>
          </div>
        </div>
      </div>

      <div className='bg-yellow-600 text-white pl-4 py-3 rounded-t-md'>
        <h1 className='font-semibold'>Item Information and Payment Summary</h1>
      </div>

      <div className='bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm'>
        <div className='flex space-x-5'>
          {/* Item Information Section */}
          <div className='bg-white rounded-md shadow-md mb-6 text-sm w-[55%]'>
            <div className='bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md'>
              <h1 className='font-semibold'>Item Information</h1>
            </div>
            <div className='px-7 py-4 text-[12.5px]'>
              <div className='flex justify-between items-center gap-x-4'>
                <div>
                  <label className="block text-gray-600 mb-1">Item ID</label>
                  <div className="flex">
                    <input
                      type="text"
                      value={formData.inventory.itemid}
                      readOnly
                      className={isEditMode ? "border border-gray-300 rounded-l pl-3 py-2 w-36 bg-white focus:outline-none uppercase" : "border border-gray-300 rounded pl-3 py-2 w-36 bg-gray-50 focus:outline-none uppercase" }
                      required
                    />
                    {isEditMode && (
                      <button 
                        onClick={handleSearchClick}
                        className="bg-gray-200 px-3 py-2 border border-gray-300 rounded-r focus:outline-none uppercase"
                      >
                        <Search size={18} />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">Type</label>
                  <input
                    type="text"
                    value={formData.inventory.type}
                    readOnly
                    className="border border-gray-300 rounded pl-3 py-2 w-36 bg-gray-50 focus:outline-none uppercase"
                  />
                </div>
              </div>

              <label className="block text-gray-600 mb-1 mt-4">Item Name</label>
              <input
                type="text"
                value={formData.inventory.name}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-4"
              />
            <div className='flex justify-between items-center space-x-3'>
              <div>
                <label className="block text-gray-600 mb-1">Purity</label>
                <input
                  type="text"
                  value={formData.inventory.purity}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-20 bg-gray-50 focus:outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Weight (g)</label>
                <input
                  type="text"
                  value={parseFloat(formData.inventory.weight).toFixed(2)}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-20 bg-gray-50 focus:outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Making Charges (RM)</label>
                <input
                  type="text"
                  value={parseFloat(formData.inventory.makingcharges).toFixed(2)}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-32 bg-gray-50 focus:outline-none uppercase"
                />
              </div>
            </div>
              <label className="block text-gray-600 mb-1 mt-4">Created By</label>
              <input
                type="text"
                value={formData.inventory.employeecreated}
                readOnly
                className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase mb-4"
              />
            </div>
          </div>
          <PaymentSummary isDisabled={isEditMode} />
        </div>    
      </div>
    </div>
  );
};

export default PurchaseDetails;