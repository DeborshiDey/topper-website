exports.handler = async () => {
  const products = [
    { id: 1, title: 'Classic A4 - Tiger', price: 70, description: '140 pages, ruled, blank, premium paper quality.', imageSrc: 'tiger.jpg', badge: 'National Animal', badgeColor: 'bg-orange-500' },
    { id: 2, title: 'Classic A4 - Lotus', price: 70, description: '140 pages, ruled, blank, premium paper quality.', imageSrc: 'lotus.jpg', badge: 'National Flower', badgeColor: 'bg-pink-500' },
    { id: 3, title: 'Classic A4 - Peacock', price: 70, description: '140 pages, ruled, blank, premium paper quality.', imageSrc: 'peacock.jpg', badge: 'National Bird', badgeColor: 'bg-green-500' },
    { id: 4, title: 'Classic A4 - Hockey', price: 70, description: '140 pages, ruled, blank, premium paper quality.', imageSrc: 'hockey.jpg', badge: 'National Sport', badgeColor: 'bg-blue-500' },
    { id: 5, title: 'Premium A4 - Mumbai', price: 50, description: '104 pages, ruled, blank, for modern thinkers.', imageSrc: 'mumbai.jpg', badge: 'City Series', badgeColor: 'bg-slate-700' },
    { id: 6, title: 'Premium A4 - Delhi', price: 50, description: '104 pages, ruled, blank, for modern thinkers.', imageSrc: 'delhi.jpg', badge: 'City Series', badgeColor: 'bg-slate-700' },
    { id: 7, title: 'Premium A4 - Kolkata', price: 50, description: '104 pages, ruled, blank, for modern thinkers.', imageSrc: 'kolkata.jpg', badge: 'City Series', badgeColor: 'bg-slate-700' },
    { id: 8, title: 'Premium A4 - Ahmedabad', price: 50, description: '104 pages, ruled, blank, for modern thinkers.', imageSrc: 'ahmedabad.jpg', badge: 'City Series', badgeColor: 'bg-slate-700' },
  ];
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ products }),
  };
};