
import React, { useRef, useEffect } from 'react';
import logoImage from '../assets/logo-transparent.png'

// Component accepts props that will be populated from your database
const TransactionInvoice = ({ 
  referenceNumber = "REF-2505001",
  date = "05/05/2025",
  customerName = "Aisyah", 
  itemType = "Emas",
  itemCode = "2123041",
  itemDescription = "Gold Ring",
  weight = "5",
  pricePerGram = "800",
  goldPrice = "4000", 
  workmanship = "496.6",
  total = "4496.6",
  salesperson = "Ahmad",
  paymentType = "Cash",
  dailyGoldRate = "800"
}) => {
  const invoiceRef = useRef(null);
  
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

  // Auto-trigger print dialog when component mounts
  useEffect(() => {
    // Small timeout to ensure the component is fully rendered
    const timer = setTimeout(() => {
      handlePrint();
    }, 500);
    
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="bg-white w-full h-full flex justify-center items-center p-2">
      {/* A5 Landscape Container */}
      <div ref={invoiceRef} className="w-[210mm] min-h-[148mm] bg-white shadow-md rounded-md overflow-hidden flex flex-col">
        {/* Invoice Header - Reduced padding */}
        <div className="flex justify-between items-center p-2 border-b border-gray-200">
          <div className="flex items-center">
            <img src={logoImage} alt="Pertukangan Emas Aliff" className="h-12 mr-3" />
            <div>
              <h1 className="text-2xl font-bold text-gray-700">Pertukangan Emas Aliff</h1>
              <p className="text-xs text-gray-500">Jewelry Repair Services</p>
              <p className="text-xs text-gray-500">Tel: 03-1234 5678</p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold text-[#059669]">SALES INVOICE</h2>
            <p className="text-xs text-gray-500">Ref: {referenceNumber}</p>
            <p className="text-xs text-gray-500">Date: {date}</p>
          </div>
        </div>

        {/* Invoice Body - With flex-grow to push footer to bottom */}
        <div className="p-2 flex-grow flex flex-col">
          {/* Customer and Information Row - Combined and compacted */}
          <div className="flex justify-between mb-2">
            <div className="w-1/2 pr-1">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex mb-1">
                  <span className="text-xs font-medium text-gray-500 w-20">Customer:</span>
                  <span className="text-xs font-semibold">{customerName}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Item Type:</span>
                  <span className="text-xs">{itemType}</span>
                </div>
              </div>
            </div>
            <div className="w-1/2 pl-1">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Salesperson:</span>
                  <span className="text-xs">{salesperson}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Payment:</span>
                  <span className="text-xs">{paymentType}</span>
                </div>
                <div className="flex">
                  <span className="text-xs font-medium text-gray-500 w-20">Gold Rate:</span>
                  <span className="text-xs">RM {dailyGoldRate}/gram</span>
                </div>
              </div>
            </div>
          </div>

          {/* Item Details - Reduced vertical spacing */}
          <div className="mb-2">
            <div className="overflow-x-auto">
                <table className="min-w-full bg-white border border-gray-200 table-fixed">
                <thead>
                    <tr className="bg-gray-100">
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Item Code</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words w-32">Description</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Weight (g)</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">RM/gram</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Gold Price</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Workmanship</th>
                    <th className="py-1 px-2 text-xs font-medium text-gray-600 text-left whitespace-normal break-words">Total (RM)</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{itemCode}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words w-32">{itemDescription}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{weight}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{pricePerGram}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{goldPrice}</td>
                    <td className="py-1 px-2 text-xs border-t border-gray-200 whitespace-normal break-words">{workmanship}</td>
                    <td className="py-1 px-2 text-xs font-bold border-t border-gray-200 whitespace-normal break-words">{total}</td>
                    </tr>
                </tbody>
                </table>
            </div>
           </div>


          {/* Payment Summary - Right aligned and compact */}
          <div className="flex justify-end mb-auto">
            <div className="w-1/3">
              <div className="bg-gray-50 p-2 rounded-md">
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Subtotal:</span>
                  <span className="text-xs">RM {goldPrice}</span>
                </div>
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-medium text-gray-500">Workmanship:</span>
                  <span className="text-xs">RM {workmanship}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span className="text-xs text-gray-700">TOTAL:</span>
                  <span className="text-sm text-[#059669]">RM {total}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer with Terms */}
          <div className="border-t border-gray-200 pt-3 mt-auto mb-2">
          {/* Added company address, SSM number and terms */}
            <div className="mb-1">
              <p className="text-xs font-semibold">Alamat: Lot 4525 - 13- E, Kg Pantai Dalam, Off Jalan Klang Lama, 59200 Kuala Lumpur.</p>
              <p className="text-xs font-semibold">SSM NUMBER - 202503094849 (003716960 - M)</p>
            </div>
            
            <div>
              <p className="text-xs font-semibold">TERMS AND CONDITION</p>
              <ol className="text-xs list-decimal pl-5 pt-0 mb-0">
                <li>SETIAP TEMPAHAN MESTILAH DITINGGALKAN CENGKERAM SEKURANG - KURANGNYA 30% DARIPADA JUMLAH HARGA.</li>
                <li>HARGA AKAN MENGIKUT PASARAN SEMASA KECUALI CENGKEREMNYA MELEBIHI 75% DARIPADA HARGA.</li>
                <li>SURAT INI HANYA SAH SEHINGGA 3 BULAN DARIPADA TARIKH BARANG TEMPAHAN YANG SIAP. SELEPAS ITU AKAN DIKIRA HILANG WANG CENGKERAM</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TransactionInvoice;