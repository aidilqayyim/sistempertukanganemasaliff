import React, { useRef, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../supabaseClient';
import logoImage from '../assets/logo-transparent.png';

const BookingInvoice3 = () => {
  const [bookingData, setBookingData] = useState(null);
  const [bookingItems, setBookingItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const invoiceRef = useRef(null);
  const search = new URLSearchParams(useLocation().search);
  const bookno = search.get("bookingNo");

  // Fetch booking data and items from database
  useEffect(() => {
    if (!bookno) {
      setError('No booking number provided');
      setLoading(false);
      return;
    }

    const fetchBookingData = async () => {
      try {
        // Fetch booking main data
        const { data: booking, error: bookingError } = await supabase
          .from('booking')
          .select('*')
          .ilike('bookno', bookno)
          .limit(1)
          .single();

        if (bookingError) {
          setError(bookingError.message);
          setLoading(false);
          return;
        }
        setBookingData(booking);

        // Fetch booking items (with inventory join)
        const { data: items, error: itemsError } = await supabase
          .from('booking_items')
          .select('*, inventory(*)')
          .eq('bookno', bookno);
        if (itemsError) {
          setError(itemsError.message);
        } else {
          setBookingItems(items || []);
        }
      } catch (err) {
        setError('Error fetching booking data');
      } finally {
        setLoading(false);
      }
    };

    fetchBookingData();
  }, [bookno]);
  
  // Function to handle print
  const handlePrint = () => {
    const printContents = invoiceRef.current.innerHTML;
    const originalContents = document.body.innerHTML;
    
    const printStyles = `
    @page {
        size: A5 landscape;
        margin: 0;
    }
    html, body {
        margin: 0;
        padding: 5px 10px;
        height: 100%;
    }
    .print-container {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
    }
    `;
    
    document.body.innerHTML = `
      <style>${printStyles}</style>
      <div class="print-container">${printContents}</div>
    `;
    
    window.print();
    
    // Restore original content after printing
    document.body.innerHTML = originalContents;
    
    // Reattach event handlers by forcing a re-render
    window.location.reload();
  };

  // Auto-trigger print dialog when component mounts and data is loaded
  useEffect(() => {
    if (bookingData && !loading) {
      const timer = setTimeout(() => {
        handlePrint();
      }, 500);

      const handleAfterPrint = () => {
        window.close();
      };

      window.addEventListener('afterprint', handleAfterPrint);

      return () => {
        clearTimeout(timer);
        window.removeEventListener('afterprint', handleAfterPrint);
      };
    }
  }, [bookingData, loading]);

  // Format date function
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB'); // DD/MM/YYYY format
  };

  // Format weight function
  const formatWeight = (weight) => {
    if (!weight) return '';
    const num = parseFloat(weight);
    if (isNaN(num)) return weight;
    
    // Count decimal places
    const decimalPlaces = (num.toString().split('.')[1] || '').length;
    
    // If 0 or 1 decimal place, format to 2 decimal places
    if (decimalPlaces <= 1) {
      return num.toFixed(2);
    }
    
    // If more than 1 decimal place, return as is
    return weight.toString();
  };

  // Show loading or error states
  if (loading) {
    return (
      <div className="bg-white w-full h-full flex justify-center items-center p-4">
        <div className="text-center">
          <p className="text-lg">Loading booking data...</p>
        </div>
      </div>
    );
  }

  if (error || !bookingData) {
    return (
      <div className="bg-white w-full h-full flex justify-center items-center p-4">
        <div className="text-center">
          <p className="text-lg text-red-600">Error: {error || 'Booking not found'}</p>
        </div>
      </div>
    );
  }

  // Structure data from database for use in the invoice
  const invoiceData = bookingData ? {
    customer: {
      name: bookingData.customername || '',
      phone: bookingData.phoneno || ''
    },
    notes: bookingData.notes || '',
    dates: {
      drop: formatDate(bookingData.dropdate),
      pickup: formatDate(bookingData.pickupdate),
      invoice: formatDate(new Date()) // Current date for invoice
    },
    invoiceNumber: bookingData.bookno || '',
    workmanship: parseFloat(bookingData.workmanship || 0).toFixed(2),
    cashamount: parseFloat(bookingData.cashamount || 0).toFixed(2),
    qramount: parseFloat(bookingData.qramount || 0).toFixed(2),
    cardamount: parseFloat(bookingData.cardamount || 0).toFixed(2),
    description: bookingData.description || ''
  } : {};

  // Calculate payment total
  const calculatePaymentTotal = () => {
    const cash = parseFloat(invoiceData.cashamount) || 0;
    const qr = parseFloat(invoiceData.qramount) || 0;
    const card = parseFloat(invoiceData.cardamount) || 0;
    return (cash + qr + card).toFixed(2);
  };

  // Calculate credit balance (total payments - workmanship)
  const calculateCreditBalance = () => {
    const totalPayments = parseFloat(calculatePaymentTotal()) || 0;
    const workmanship = parseFloat(invoiceData.workmanship) || 0;
    return (totalPayments - workmanship).toFixed(2);
  };

  return (
    <div className="bg-white w-full h-full flex justify-center items-center p-4">
      {/* A5 Landscape Container */}
      <div ref={invoiceRef} className="w-[210mm] min-h-[148mm] bg-white shadow-md rounded-md overflow-hidden flex flex-col">
        {/* Invoice Header */}
        <div className="flex justify-between items-center p-2 border-b border-gray-200">
          <div className="flex items-center">
            {/* Logo */}
            <img src={logoImage} alt="Pertukangan Emas Aliff" className="h-12 mr-3" />
            <div>
              <h1 className="text-2xl font-bold text-gray-700">Pertukangan Emas Aliff</h1>
              <p className="text-xs text-gray-500">Jewelry Repair Services</p>
              <p className="text-xs text-gray-500">Tel: 019-5557417</p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold text-[#323333]">COMPLETION COPY</h2>
            <p className="text-sm text-gray-500">#{invoiceData.invoiceNumber}</p>
          </div>
        </div>

        {/* Invoice Body */}
        <div className="pt-2 pl-2 pr-2 flex-grow flex flex-col">
          {/* Customer and Date Information */}
          <div className="flex justify-between">
            <div className="w-1/2">
              <h3 className="text-sm font-semibold text-gray-600 mb-1">Customer Details</h3>
              <div className="bg-gray-50 rounded-md">
                <div className="flex mb-1">
                  <span className="text-xs font-medium text-gray-500 w-24">Name:</span>
                  <span className="text-sm font-semibold">{invoiceData.customer.name.toUpperCase()}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-24">Tel. No:</span>
                  <span className="text-sm">{invoiceData.customer.phone}</span>
                </div>
              </div>
            </div>
            <div className="w-1/2 pl-4">
              <h3 className="text-sm font-semibold text-gray-600 mb-1">Invoice Information</h3>
              <div className="bg-gray-50 rounded-md">
                <div className="flex justify-between mb-1">
                  <span className="text-xs text-gray-500">Invoice Date:</span>
                  <span className="text-xs">{invoiceData.dates.invoice}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-xs text-gray-500">Invoice Number:</span>
                  <span className="text-xs">{invoiceData.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-gray-500">Pickup Date:</span>
                  <span className="text-xs">{invoiceData.dates.pickup}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Item Details */}
          <div className="mb-0">
            <h3 className="text-[12px] font-semibold text-gray-600 mb-2">Item Details</h3>
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white border border-gray-200 p-2 flex-grow">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="py-1 px-2 text-[10px] font-medium text-gray-600 text-left">Item Code</th>
                    <th className="py-1 px-2 text-[10px] font-medium text-gray-600 text-left">Item Name</th>
                    <th className="py-1 px-2 text-[10px] font-medium text-gray-600 text-left">Description</th>
                    <th className="py-1 px-2 text-[10px] font-medium text-gray-600 text-left">Weight</th>
                    <th className="py-1 px-2 text-[10px] font-medium text-gray-600 text-left">Purity</th>
                    <th className="py-1 px-2 text-[10px] font-medium text-gray-600 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookingItems.map((item, index) => (
                    <tr key={index}>
                      <td className="py-1 px-2 text-[11px] border-t border-gray-200">{item.itemid}</td>
                      <td className="py-1 px-2 text-[11px] border-t border-gray-200">{(item.inventory?.name || '').toUpperCase()}</td>
                      <td className="py-1 px-2 text-[11px] border-t border-gray-200">{item.description.toUpperCase()}</td>
                      <td className="py-1 px-2 text-[11px] border-t border-gray-200">{formatWeight(item.inventory?.weight)}</td>
                      <td className="py-1 px-2 text-[11px] border-t border-gray-200">{(item.inventory?.purity || '').toUpperCase()}</td>
                      <td className="py-1 px-2 text-[11px] border-t border-gray-200">
                        <span className="text-yellow-800 px-2 py-1 rounded-full text-xs font-medium">
                          COMPLETED
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Description/Notes and Payment Section - Side by Side */}
          <div className="flex gap-4 mt-1">
            {/* Left Side - Description and Notes */}
            <div className="flex-1">
              {/* Description Section */}
              <div className="mb-2">
                <h3 className="text-[12px] font-semibold text-gray-600">Description</h3>
                <div className="bg-gray-50 p-2 rounded-md min-h-[30px]">
                  <p className="text-[12px]">{(invoiceData.description || '').toUpperCase()}</p>
                </div>
              </div>
              {/* Notes Section */}
              <div>
                <h3 className="text-[12px] font-semibold text-gray-600">Notes</h3>
                <div className="bg-gray-50 p-2 rounded-md min-h-[30px]">
                  <p className="text-[12px]">{(invoiceData.notes || '').toUpperCase()}</p>
                </div>
              </div>
            </div>

            {/* Right Side - Payment Section */}
            <div className="w-[35%]">
              {/* Service Summary */}
              <div className="mb-0">
                <div className="bg-gray-50 p-2 rounded-md">
                  <div className="flex justify-between font-bold">
                    <span className="text-xs font-medium text-gray-700">Total Amount:</span>
                    <span className="text-sm">RM {invoiceData.workmanship}</span>
                  </div>
                </div>
              </div>

              {/* Payment Details */}
              <div>
                <div className="bg-blue-50 rounded-md px-2">
                  <h4 className="text-xs font-semibold text-gray-700 mb-1">Payment Breakdown:</h4>
                  {invoiceData.cashamount > 0 && (
                    <div className="flex justify-between mb-1">
                      <span className="text-xs text-gray-600">Cash:</span>
                      <span className="text-xs">RM {parseFloat(invoiceData.cashamount).toFixed(2)}</span>
                    </div>
                  )}
                  {invoiceData.qramount > 0 && (
                    <div className="flex justify-between mb-1">
                      <span className="text-xs text-gray-600">QR Transfer:</span>
                      <span className="text-xs">RM {parseFloat(invoiceData.qramount).toFixed(2)}</span>
                    </div>
                  )}
                  {invoiceData.cardamount > 0 && (
                    <div className="flex justify-between mb-1">
                      <span className="text-xs text-gray-600">Card:</span>
                      <span className="text-xs">RM {parseFloat(invoiceData.cardamount).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold">
                    <span className="text-xs text-gray-700">TOTAL:</span>
                    <span className="text-sm text-[#059669]">RM {calculatePaymentTotal()}</span>
                  </div>
                  {parseFloat(calculateCreditBalance()) !== 0 && (
                    <div className="flex justify-between mt-1 pt-1 border-t border-gray-300">
                      <span className="text-xs text-gray-600">Credit Balance:</span>
                      <span className={`text-xs ${parseFloat(calculateCreditBalance()) > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {parseFloat(calculateCreditBalance()) > 0 ? '+' : ''}RM {calculateCreditBalance()}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className='flex justify-between border-t border-gray-200 pt-2 mt-auto'>
            <div className="mb-1 text-[9px] w-[70%]">
              <div className="mb-1">
                <p className="font-semibold">Alamat: Lot 4525 - 13- E, Kg Pantai Dalam, Off Jalan Klang Lama, 59200 Kuala Lumpur.</p>
                <p className="font-semibold">SSM NUMBER - 202503094849 (003716960 - M)</p>
              </div>
              
              <div>
                <p className="font-semibold">TERMS AND CONDITION</p>
                <ol className="list-decimal pl-5 pt-0 mb-0">
                  <li>SETIAP TEMPAHAN MESTILAH DITINGGALKAN CENGKERAM SEKURANG - KURANGNYA 30% DARIPADA JUMLAH HARGA.</li>
                  <li>HARGA AKAN MENGIKUT PASARAN SEMASA KECUALI CENGKEREMNYA MELEBIHI 75% DARIPADA HARGA.</li>
                  <li>SURAT INI HANYA SAH SEHINGGA 3 BULAN DARIPADA TARIKH BARANG TEMPAHAN YANG SIAP. SELEPAS ITU AKAN DIKIRA HILANG WANG CENGKERAM</li>
                </ol>
              </div>
            </div>
            <div className='w-[30%] flex justify-end items-end space-x-3'>
              {/* Signature Lines - bottom right using grid */}
              <div className="justify-center items-center text-center">
                <div className="border-b border-black w-24 mb-1"></div>
                <p className="text-[11px] font-medium">Signature</p>
              </div>
              <div className="justify-center items-center text-center">
                <div className="border-b border-black w-24 mb-1"></div>
                <p className="text-[11px] font-medium">Received by</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingInvoice3;

/*
USAGE EXAMPLE:

// In your parent component where you fetch data from database:
import React, { useEffect, useState } from 'react';
import BookingInvoice from './BookingInvoice';

const InvoicePage = () => {
  const [bookingData, setBookingData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    // Example function to fetch data from your database
    const fetchBookingData = async () => {
      try {
        // Replace with your actual API call
        const response = await fetch('/api/bookings/123');
        const data = await response.json();
        setBookingData(data);
      } catch (error) {
        console.error('Error fetching booking data:', error);
      } finally {
        setLoading(false);
      }
    };
    
    fetchBookingData();
  }, []);
  
  if (loading) {
    return <div>Loading...</div>;
  }
  
  if (!bookingData) {
    return <div>No booking data found</div>;
  }
  
  return (
    <BookingInvoice
      customerName={bookingData.customerName}
      customerPhone={bookingData.customerPhone}
      itemCode={bookingData.itemCode}
      itemDescription={bookingData.itemDescription}
      itemStatus={bookingData.status}
      itemNotes={bookingData.notes}
      dropDate={bookingData.dropDate}
      pickupDate={bookingData.pickupDate}
      invoiceDate={bookingData.invoiceDate}
      invoiceNumber={bookingData.invoiceNumber}
    />
  );
};
*/