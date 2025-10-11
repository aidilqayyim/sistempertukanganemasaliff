import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import { useNavigate } from 'react-router-dom';

const ItemDetails = () => {
  const [data, setData] = useState(null);
  const [editData, setEditData] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const search = new URLSearchParams(useLocation().search);
  const itemid = search.get("ItemID");

  const navigate = useNavigate();

  useEffect(() => {
    if (!itemid) return;

    const getData = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .ilike('itemid', itemid)
        .limit(1)
        .single();

      if (error) setError(error.message);
      else {
        setData(data);
        setEditData({ ...data }); // deep copy for editing
      }
      setLoading(false);
    };

    getData();
  }, [itemid]);

  const handleEditToggle = () => {
    if (isEditMode) {
      setEditData({ ...data });
    }
    setIsEditMode(!isEditMode);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'weight') {
      const numValue = parseFloat(value);
      if (numValue > 999999.9999) {
        window.alert("Weight cannot exceed 999,999.9999g");
        return;
      }
    }
    
    setEditData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

const handleSave = async () => {
  const { itemid, name, weight, purity, datecreated, type, status } = editData;

  // Check for required fields with proper validation
  if (!name || name.trim() === '') {
    window.alert("Please enter an item name.");
    return;
  }

  if (!weight || isNaN(parseFloat(weight)) || parseFloat(weight) <= 0) {
    window.alert("Please enter a valid weight.");
    return;
  }

  if (!purity || purity.trim() === '') {
    window.alert("Please enter purity.");
    return;
  }

  if (!type || type.trim() === '') {
    window.alert("Please select a type.");
    return;
  }

  if (!itemid || itemid.trim() === '') {
    window.alert("Item ID is missing.");
    return;
  }

  if (!status || status.trim() === '') {
    window.alert("Please select a status.");
    return;
  }

  // Format weight based on decimal places
  const weightNum = parseFloat(weight);
  const decimalPlaces = (weightNum.toString().split('.')[1] || '').length;
  const formattedWeight = decimalPlaces <= 2 
    ? weightNum.toFixed(2) 
    : decimalPlaces > 4 
      ? weightNum.toFixed(4) 
      : weightNum.toFixed(decimalPlaces);

  setLoading(true);

  // Store the original itemid before update
  const originalItemId = itemid;

  const { error: updateError } = await supabase
    .from('inventory')
    .update({ 
      name: name.trim(), 
      weight: formattedWeight, 
      purity: purity.trim(), 
      datecreated, 
      type: type.trim(), 
      status: status.trim() 
    })
    .eq('itemid', itemid);

  if (updateError) {
    setError(updateError.message);
    window.alert(`Error updating item: ${updateError.message}`);
    setLoading(false);
    return;
  }

  // After successful update, fetch the record to get the potentially new itemid
  // First try with the original itemid
  let { data: updatedData, error: refreshError } = await supabase
    .from('inventory')
    .select('*')
    .eq('itemid', originalItemId)
    .single();

  // If not found with original itemid, it means the itemid changed due to type change
  if (refreshError && refreshError.code === 'PGRST116') {
    // Search for the record by other unique identifiers (you might need to add a unique internal ID)
    // For now, let's search by the combination of name, weight, and type which should be unique enough
    const { data: searchData, error: searchError } = await supabase
      .from('inventory')
      .select('*')
      .eq('name', name.trim())
      .eq('weight', formattedWeight)
      .eq('type', type.trim())
      .limit(1)
      .single();

    if (searchError) {
      setError(searchError.message);
      window.alert('Item updated but could not refresh data. Please navigate back and find the item manually.');
      setLoading(false);
      return;
    }

    updatedData = searchData;
    refreshError = null;
  }

  if (refreshError) {
    setError(refreshError.message);
    window.alert('Item updated but could not refresh data.');
    setLoading(false);
    return;
  }

  // Update the URL if itemid changed
  if (updatedData.itemid !== originalItemId) {
    // Update the URL to reflect the new itemid
    const newUrl = window.location.pathname + `?ItemID=${updatedData.itemid}`;
    window.history.replaceState({}, '', newUrl);
    
    window.alert(`Item updated successfully! Item ID changed from ${originalItemId} to ${updatedData.itemid} due to type change.`);
  } else {
    window.alert('Item updated successfully!');
  }

  // Update the component state with the new data
  setData(updatedData);
  setEditData({ ...updatedData });
  setIsEditMode(false);

  setLoading(false);

  // Optional: Reload the page to ensure everything is fresh
  window.location.reload();
};

  const renderTypeOptions = (currentStatus) => {
    const options = ['emas', 'perak', 'suasa', 'emas second'];
    return options
      .filter(status => status !== currentStatus.toLowerCase())
      .map((status) => (
        <option key={status} value={status}>
          {status.toUpperCase()}
        </option>
      ));
  };

  const [relatedRecords, setRelatedRecords] = useState({
  purchase: [],
  booking: [],
  transaction: [],
  installments: [],
  bulkorder: []
});

useEffect(() => {
  if (!itemid) return;

  const fetchRelatedRecords = async () => {
    setLoading(true);


    // Fetch booking_items for this itemid to get all booknos
    const [purchaseRes, bookingItemsRes, transactionRes, installmentsRes, bulkOrderItemsRes] = await Promise.all([
      supabase.from('purchase').select('*').eq('itemid', itemid).order('purchaseno', { ascending: true }),
      supabase.from('booking_items').select('bookno').eq('itemid', itemid),
      supabase.from('transaction').select('*').eq('itemid', itemid).order('refno', { ascending: true }),
      supabase.from('installments').select('*').eq('itemid', itemid).order('installmentno', { ascending: true }),
      supabase.from('bulkorder_items').select('bulkno').eq('itemid', itemid)
    ]);

    // Get all booknos for this item
    const booknos = (bookingItemsRes.data || []).map(bi => bi.bookno);
    let bookingRes = { data: [], error: null };
    if (booknos.length > 0) {
      // Fetch all booking records for these booknos
      bookingRes = await supabase
        .from('booking')
        .select('*')
        .in('bookno', booknos)
        .order('bookno', { ascending: true });
    }

    // ✅ DEBUGGING: Log each result here
    console.log('Purchase Records:', purchaseRes.data);
    console.log('Booking Records:', bookingRes.data);
    console.log('Transaction Records:', transactionRes.data);
    console.log('Installment Records:', installmentsRes.data);
    console.log('Bulk Order Items:', bulkOrderItemsRes.data);

    // Fetch bulk order details if bulk order items exist
    let bulkOrderRes = { data: [], error: null };
    if (bulkOrderItemsRes.data && bulkOrderItemsRes.data.length > 0) {
      const bulknos = bulkOrderItemsRes.data.map(item => item.bulkno);
      bulkOrderRes = await supabase
        .from('bulkorder')
        .select('*')
        .in('bulkno', bulknos)
        .order('bulkno', { ascending: true });
      
      console.log('Bulk Order Records:', bulkOrderRes.data);
    }

    if (purchaseRes.error || bookingItemsRes.error || bookingRes.error || transactionRes.error || installmentsRes.error || bulkOrderItemsRes.error || bulkOrderRes.error) {
      setError(purchaseRes.error?.message || bookingItemsRes.error?.message || bookingRes.error?.message || transactionRes.error?.message || installmentsRes.error?.message || bulkOrderItemsRes.error?.message || bulkOrderRes.error?.message);
    } else {
      setRelatedRecords({
        purchase: purchaseRes.data || [],
        booking: bookingRes.data || [],
        transaction: transactionRes.data || [],
        installments: installmentsRes.data || [],
        bulkorder: bulkOrderRes.data || []
      });
    }

    setLoading(false);
  };

  fetchRelatedRecords();
}, [itemid]);


const handleMarkAsLost = async () => {
  const confirmed = window.confirm("Are you sure you want to mark this item as lost?");
  if (!confirmed) return;

  setLoading(true);

  try {
    // Step 1: Update the booking status from 'completed' back to 'in repair'
    const { error: updateBookingError } = await supabase
      .from('inventory')
      .update({ status: 'lost' })
      .eq('itemid', itemid);

    if (updateBookingError) {
      setError(updateBookingError.message);
      setLoading(false);
      return;
    } else {
      window.alert('Item has been marked as LOST.');
      navigate(-1);
    }

  } catch (error) {
    setError(error.message);
  }

  setLoading(false);
};

const handleMarkAsFound = async () => {
  const confirmed = window.confirm("Are you sure you want to mark this item as found?");
  if (!confirmed) return;

  setLoading(true);

  try {
    // First, check all related records to determine the appropriate status
    const [purchaseRes, bookingRes, transactionRes] = await Promise.all([
      supabase.from('purchase').select('status').eq('itemid', itemid),
      supabase.from('booking').select('status').eq('itemid', itemid),
      supabase.from('transaction').select('status').eq('itemid', itemid),
    ]);

    if (purchaseRes.error || bookingRes.error || transactionRes.error) {
      setError(purchaseRes.error?.message || bookingRes.error?.message || transactionRes.error?.message);
      setLoading(false);
      return;
    }

    // Combine all related records
    const allRelatedRecords = [
      ...(purchaseRes.data || []),
      ...(bookingRes.data || []),
      ...(transactionRes.data || [])
    ];

    let newStatus = 'available'; // Default status

    if (allRelatedRecords.length > 0) {
      // Check if any record has pending or open status
      const hasPendingOrOpen = allRelatedRecords.some(record => 
        record.status.toLowerCase() === 'pending' || record.status.toLowerCase() === 'open'
      );

      // Check if any record has closed status
      const hasClosed = allRelatedRecords.some(record => 
        record.status.toLowerCase() === 'closed'
      );

      if (hasPendingOrOpen) {
        newStatus = 'reserved';
      } else if (hasClosed) {
        newStatus = 'sold';
      }
      // If neither pending/open nor closed, it remains 'available'
    }

    // Update the inventory status
    const { error: updateError } = await supabase
      .from('inventory')
      .update({ status: newStatus })
      .eq('itemid', itemid);

    if (updateError) {
      setError(updateError.message);
      setLoading(false);
      return;
    } else {
      window.alert(`Item has been marked as found and status updated to ${newStatus.toUpperCase()}.`);
      
      // Refresh the data to reflect changes
      const { data: updatedData, error: refreshError } = await supabase
        .from('inventory')
        .select('*')
        .eq('itemid', itemid)
        .single();

      if (refreshError) {
        setError(refreshError.message);
      } else {
        setData(updatedData);
        setEditData({ ...updatedData });
      }
      
      navigate(-1);
    }

  } catch (error) {
    setError(error.message);
  }

  setLoading(false);
};

  return (
    <div className="bg-gray-100 min-h-screen px-4 py-2">
      {data ? (
        <>
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-semibold text-gray-700">Item Details</h1>
            <div className="text-5xl font-bold text-red-500">{itemid}</div>
          </div>

          <div className="bg-yellow-600 text-white py-3 px-4 flex justify-between items-center rounded-t-md">
            <h2 className="font-semibold">Item Information</h2>
            <div>
              {editData.status.toLowerCase() !== 'lost' ? (
                <button
                  onClick={handleMarkAsLost}
                  className="bg-red-600 hover:bg-red-800 text-white px-4 py-1 rounded text-sm mr-2 duration-100"
                >
                  Mark as Lost
                </button>
              ) : (
                <button
                  onClick={handleMarkAsFound}
                  className="bg-green-700 hover:bg-green-900 duration-100 text-white px-4 py-1 rounded text-sm mr-2"
                >
                  Mark as Found
                </button>
              )}
              <button
                onClick={handleEditToggle}
                className="bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-1 rounded text-sm"
              >
                {isEditMode ? 'Cancel' : 'Settings'}
              </button>
              {isEditMode && (
                <button
                  onClick={handleSave}
                  disabled={loading}
                  className="bg-gray-800 hover:bg-gray-900 duration-100 text-white px-4 py-1 rounded text-sm ml-2"
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>

              )}
            </div>
          </div>

          <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-4 text-[13.5px]">
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {/* Left */}
                      <div>
                        <div className="mb-3">
                        <label className="block text-gray-600 mb-1">Item Name</label>
                        <input
                          name="name"
                          type="text"
                          value={editData.name}
                          onChange={handleInputChange}
                          readOnly={!isEditMode}
                          required
                          maxLength={30}
                          className={`border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase ${!isEditMode && 'bg-gray-50'}`}
                        />
                        </div>

                          <div className="mb-3">
                          <label className="block text-gray-600 mb-1">Weight (g)</label>
                          {isEditMode ? (
                            <input
                            name="weight"
                            type="number"
                            value={editData.weight}
                            onChange={handleInputChange}
                            required
                            className={`border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase ${!isEditMode && 'bg-gray-50'}`}
                            />
                          ) : (
                            <input
                            name="weight"
                            type="text"
                            value={parseFloat(editData.weight).toFixed(
                              Math.max(2, (editData.weight.toString().split('.')[1] || '').length)
                            )}
                            readOnly
                            className={`border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase ${!isEditMode && 'bg-gray-50'}`}
                            />
                          )}
                          </div>

                          <div className="mb-0">
                          <label className="block text-gray-600 mb-1">Purity</label>
                          <input
                          name="purity"
                          type="text"
                          value={editData.purity}
                          onChange={handleInputChange}
                          readOnly={!isEditMode}
                          required
                          maxLength={10}
                          className={`border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase ${!isEditMode && 'bg-gray-50'}`}
                          />
                          </div>

                          <div className="mb-0 mt-3">
                          <label className="block text-gray-600 mb-1">Type</label>
                          {isEditMode ? (
                          <select
                            name="type"
                            value={editData.type}
                            onChange={handleInputChange}
                            className="border border-gray-300 rounded px-3 py-2 w-full focus:outline-none uppercase"
                          >
                            <option value={editData.type}>{editData.type.toUpperCase()}</option>
                            {renderTypeOptions(editData.type)}
                          </select>
                          ) : (
                          <input
                            type="text"
                            value={editData.type}
                            readOnly
                            className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                          />
                          )}
                          </div>
                          </div>

                          {/* Right */}
              <div>
                <div className="mb-3">
                  <label className="block text-gray-600 mb-1">Item ID</label>
                  <input
                    type="text"
                    value={editData.itemid}
                    readOnly
                    className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                  />
                </div>

                <div className="mb-3 grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-600 mb-1">Date Created</label>
                    <input
                      name="datecreated"
                      type="text"
                      value={editData.datecreated ? new Date(editData.datecreated)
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
                      className={`border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase`}
                    />
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-1">Created By</label>
                    <input
                      name="employeecreated"
                      type="text"
                      value={editData.employeecreated}
                      readOnly
                      className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                    />
                  </div>
                </div>

                <div className="mb-0">
                  <label className="block text-gray-600 mb-1">Status</label>
                  <input
                    type="text"
                    value={editData.status}
                    readOnly
                    className="border border-gray-300 rounded px-3 py-2 w-full bg-gray-50 focus:outline-none uppercase"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Item Usage Section */}
          <div className="bg-yellow-600 text-white pl-4 py-3 rounded-t-md">
            <h2 className="font-semibold">This item can be found in</h2>
          </div>
          <div className="bg-white px-6 py-4 rounded-b-md shadow-sm mb-6 text-sm">
            {loading ? (
              <div className="text-gray-500">Checking related records...</div>
            ) : (
              <>
                {(relatedRecords.purchase.length === 0 &&
                  relatedRecords.booking.length === 0 &&
                  relatedRecords.transaction.length === 0 &&
                  relatedRecords.installments.length === 0 &&
                  relatedRecords.bulkorder.length === 0) ? (
                  <div className="text-center text-gray-500">No existing record found</div>
                ) : (
                  <>
                  
                    {relatedRecords.purchase.length > 0 && (
                      <>
                        
                      <div className="font-medium text-gray-700 mt-2 mb-2 text-base">Purchases</div>
                        <table className="w-full border text-sm mb-4 text-center text-gray-600">
                          <thead className="bg-gray-100">
                            <tr className='bg-yellow-600 text-white text-sm'>
                              <th className="border px-2 py-2 font-semibold">Purchase No</th>
                              <th className="border px-2 py-2 font-semibold">Date</th>
                              <th className="border px-2 py-2 font-semibold">Customer Name</th>
                              <th className="border px-2 py-2 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className='uppercase'>
                            {relatedRecords.purchase.map((record, index) => (
                              <tr key={record.purchaseno} className={`text-sm hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}>
                                <td className="p-2 border text-center">
                                  <Link to={`/purchase/purchaseDetails?purchaseNo=${record.purchaseno}`} className="text-blue-500 hover:text-blue-700 underline uppercase">
                                    {record.purchaseno}
                                  </Link>
                                </td>
                                <td className="border px-2 py-2">                      
                                  {record.date
                                    ? new Date(record.date)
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
                                    : '-'
                                  }
                                </td>
                                <td className="border px-2 py-2">{record.customername}</td>
                                <td className="border px-2 py-2">{record.status.toUpperCase()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}

                    {relatedRecords.transaction.length > 0 && (
                      <>
                        
                        <div className="font-medium text-gray-700 mt-2 mb-2 text-base">Transactions</div>
                        <table className="w-full border text-sm mb-4 text-center text-gray-600">
                          <thead className="bg-gray-100">
                            <tr className='bg-yellow-600 text-white text-sm'>
                              <th className="border px-2 py-2 font-semibold">Reference No</th>
                              <th className="border px-2 py-2 font-semibold">Date</th>
                              <th className="border px-2 py-2 font-semibold">Customer Name</th>
                              <th className="border px-2 py-2 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className='uppercase'>
                            {relatedRecords.transaction.map((record, index) => (
                              <tr key={record.refno} className={`text-sm hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}>
                                <td className="p-2 border text-center">
                                  <Link to={`/transaction/transactionDetails?RefNo=${record.refno}`} className="text-blue-500 hover:text-blue-700 underline uppercase">
                                    {record.refno}
                                  </Link>
                                </td>
                                <td className="border px-2 py-2">                      
                                  {record.date
                                    ? new Date(record.date)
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
                                    : '-'
                                  }
                                </td>
                                <td className="border px-2 py-2">{record.customername}</td>
                                <td className="border px-2 py-2">{record.status.toUpperCase()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}

                    {relatedRecords.booking.length > 0 && (
                      <>
                        <div className="font-medium text-gray-700 mt-2 mb-2 text-base">Bookings</div>
                        <table className="w-full border text-sm mb-4 text-center text-gray-600">
                          <thead className="bg-gray-100">
                            <tr className='bg-yellow-600 text-white text-sm'>
                              <th className="border px-2 py-2 font-semibold">Booking No</th>
                              <th className="border px-2 py-2 font-semibold">Customer Name</th>
                              <th className="border px-2 py-2 font-semibold">Pickup Date</th>
                              <th className="border px-2 py-2 font-semibold">Drop Date</th>
                              <th className="border px-2 py-2 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className='uppercase'>
                            {relatedRecords.booking.map((record, index) => (
                              <tr key={record.bookno} className={`text-sm hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}>
                                <td className="p-2 border text-center">
                                  <Link to={`/booking/bookingDetails?bookingNo=${record.bookno}`} className="text-blue-500 hover:text-blue-700 underline uppercase">
                                    {record.bookno}
                                  </Link>
                                </td>
                                <td className="border px-2 py-2">{record.customername}</td>
                                <td className="border px-2 py-2">{record.pickupdate}</td>
                                <td className="border px-2 py-2">{record.dropdate}</td>
                                <td className="border px-2 py-2">{record.status}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}

                    {relatedRecords.installments && relatedRecords.installments.length > 0 && (
                      <>
                        <div className="font-medium text-gray-700 mt-2 mb-2 text-base">Installments</div>
                        <table className="w-full border text-sm mb-4 text-center text-gray-600">
                          <thead className="bg-gray-100">
                            <tr className='bg-yellow-600 text-white text-sm'>
                              <th className="border px-2 py-2 font-semibold">Installment No</th>
                              <th className="border px-2 py-2 font-semibold">Date</th>
                              <th className="border px-2 py-2 font-semibold">Customer Name</th>
                              <th className="border px-2 py-2 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className='uppercase'>
                            {relatedRecords.installments.map((record, index) => (
                              <tr key={record.installmentno} className={`text-sm hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}>
                                <td className="p-2 border text-center">
                                  <Link to={`/transaction/installmentsDetails?InstallmentNo=${record.installmentno}`} className="text-blue-500 hover:text-blue-700 underline uppercase">
                                    {record.installmentno}
                                  </Link>
                                </td>
                                <td className="border px-2 py-2">                       
                                  {record.date
                                    ? new Date(record.date)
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
                                    : '-'
                                  }
                                </td>
                                <td className="border px-2 py-2">{record.customername}</td>
                                <td className="border px-2 py-2">{record.status.toUpperCase()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}

                    {relatedRecords.bulkorder && relatedRecords.bulkorder.length > 0 && (
                      <>
                        <div className="font-medium text-gray-700 mt-2 mb-2 text-base">Bulk Orders</div>
                        <table className="w-full border text-sm mb-4 text-center text-gray-600">
                          <thead className="bg-gray-100">
                            <tr className='bg-yellow-600 text-white text-sm'>
                              <th className="border px-2 py-2 font-semibold">Bulk Order No</th>
                              <th className="border px-2 py-2 font-semibold">Date</th>
                              <th className="border px-2 py-2 font-semibold">Customer Name</th>
                              <th className="border px-2 py-2 font-semibold">Status</th>
                            </tr>
                          </thead>
                          <tbody className='uppercase'>
                            {relatedRecords.bulkorder.map((record, index) => (
                              <tr key={record.bulkno} className={`text-sm hover:bg-gray-200 duration-200 ${index % 2 === 0 ? 'bg-gray-50' : 'bg-gray-100'}`}>
                                <td className="p-2 border text-center">
                                  <Link to={`/bulkorder/bulkorderDetails?bulkNo=${record.bulkno}`} className="text-blue-500 hover:text-blue-700 underline uppercase">
                                    {record.bulkno}
                                  </Link>
                                </td>
                                <td className="border px-2 py-2">                       
                                  {record.date
                                    ? new Date(record.date)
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
                                    : '-'
                                  }
                                </td>
                                <td className="border px-2 py-2">{record.customername}</td>
                                <td className="border px-2 py-2">{record.status.toUpperCase()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}

                  </>
                )}
              </>
            )}
          </div>
        </>
      ) : (
        <div className="text-gray-500 text-center py-10">
          {error ? `Error: ${error}` : 'Loading item details...'}
        </div>
      )}
    </div>
  );
};

export default ItemDetails;
