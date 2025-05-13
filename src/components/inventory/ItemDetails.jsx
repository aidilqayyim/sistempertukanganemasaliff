import React from 'react';
import { useLocation } from 'react-router-dom';

const ItemDetails = () => {
  const search = new URLSearchParams(useLocation().search);
  const itemid = search.get("ItemID");

  return (
    <div>
        {itemid}
    </div>
  )
}

export default ItemDetails