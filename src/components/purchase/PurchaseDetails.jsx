import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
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

  const getCurrentDateTimeLocal = () => {
    const now = new Date();

    // Convert to Malaysia Time (UTC+8)
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const malaysiaTime = new Date(utc + 8 * 60 * 60000);

    return malaysiaTime.toISOString(); // Return ISO string for database compatibility
  };

  // Updated Cancel Purchase function
  const handleCancelPurchase = async () => {
    const confirmed = window.confirm('Are you sure you want to cancel this purchase?');
    if (!confirmed) return;

    setLoading(true);

    try {
      const { purchaseno, inventory } = data;

      // Step 1: Update the purchase status to cancelled with the current timestamp
      const { error: cancelError } = await supabase
        .from('purchase')
        .update({
          status: 'cancelled',
          dateupdated: getCurrentDateTimeLocal(), // Add timestamp
        })
        .eq('purchaseno', purchaseno);

      if (cancelError) {
        setError(cancelError.message);
        setLoading(false);
        return;
      }

      // Step 2: Update the inventory status to lost
      const { error: inventoryError } = await supabase
        .from('inventory')
        .update({ status: 'lost (cancelled purchase)' })
        .eq('itemid', inventory.itemid);

      if (inventoryError) {
        setError(inventoryError.message);
        setLoading(false);
        return;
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

        window.alert('Purchase has been cancelled.');

        navigate('/purchase/purchaseListing');
        return;
      }
    } catch (error) {
      setError(error.message);
      window.alert(`Error cancelling purchase: ${error.message}`);
    }

    setLoading(false);
  };

  // Updated Save function - removed item change handling
  const handleSave = async () => {
    const { customername, phoneno, icno, purchaseno } = editData;

    if (!customername || !phoneno || !icno) {
      window.alert('Please fill in all required fields.');
      return;
    }

    setLoading(true);

    try {
      // Update the purchase record with the current timestamp
      const { error: purchaseError } = await supabase
        .from('purchase')
        .update({
          customername,
          phoneno,
          icno,
          dateupdated: getCurrentDateTimeLocal(), // Add timestamp
        })
        .eq('purchaseno', purchaseno);

      if (purchaseError) {
        setError(purchaseError.message);
        setLoading(false);
        return;
      }

      // Refresh purchase data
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
        window.alert('Purchase updated successfully.');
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
    setEditData(prev => ({ ...prev, [name]: value }));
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
                            .toLocaleString('en-MY', {
                              day: '2-digit',
                              month: '2-digit',
                              year: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                              hour12: true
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
                  <input
                    type="text"
                    value={formData.inventory.itemid}
                    readOnly
                    className="border border-gray-300 rounded pl-3 py-2 w-36 bg-gray-50 focus:outline-none uppercase"
                    required
                  />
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
                  className="border border-gray-300 rounded px-3 py-2 w-[90%] bg-gray-50 focus:outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Weight (g)</label>
                <input
                  type="text"
                  value={formData.inventory.weight}
                  readOnly
                  className="border border-gray-300 rounded px-3 py-2 w-[90%] bg-gray-50 focus:outline-none uppercase"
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