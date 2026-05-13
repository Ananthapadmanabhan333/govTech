import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { format } from 'date-fns';

const AnalyticsCommandCenter = () => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchCCData = async () => {
            try {
                const res = await axios.get('/analytics/command-center');
                setData(res.data);
            } catch (error) {
                console.error('Error fetching Command Center data:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchCCData();
    }, []);

    if (loading) return <div style={{ padding: '20px', textAlign: 'center' }}>Loading Command Center...</div>;
    if (!data) return <div style={{ padding: '20px', color: 'red' }}>Failed to load data. Access Restricted?</div>;

    const { efficiencyScores, heatmapData, trendData, aiInsights } = data;

    // Helper to determine Heatmap Color
    const getHeatmapColor = (intensity) => {
        if (intensity > 50) return '#ff4d4d'; // Red (Critical)
        if (intensity > 20) return '#ffaa00'; // Orange
        return '#00b894'; // Green (Safe)
    };

    return (
        <div style={{ padding: '20px', fontFamily: 'Inter, sans-serif' }}>
            <div style={{ marginBottom: '30px', borderBottom: '2px solid var(--gov-primary)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 style={{ margin: 0, color: 'var(--gov-primary)' }}>Analytics Command Center</h1>
                    <p style={{ margin: '5px 0 0', color: '#666' }}>National Governance Monitoring System | AI v2.0</p>
                </div>
                <div style={{ textAlign: 'right', fontSize: '12px', color: '#888' }}>
                    Authenticated as Admin | {format(new Date(), 'dd MMM yyyy HH:mm')}
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '25px' }}>

                {/* row 1: Heatmap + Sentiment */}
                <div className="gov-card">
                    <h3 style={{ borderBottom: '1px solid #eee', paddingBottom: '10px' }}>Geospatial Grievance Heatmap</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '10px' }}>
                        {heatmapData.length > 0 ? heatmapData.map((area, idx) => (
                            <div key={idx} style={{
                                backgroundColor: getHeatmapColor(area.intensity),
                                color: 'white', padding: '12px', borderRadius: '8px', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                            }}>
                                <div style={{ fontSize: '10px', opacity: 0.8, textTransform: 'uppercase' }}>{area['submitter.Jurisdiction.type'] || 'Area'}</div>
                                <div style={{ fontWeight: 'bold', fontSize: '13px', margin: '4px 0' }}>
                                    {area['submitter.Jurisdiction.name'] || `ID ${area.jurisdictionId}`}
                                </div>
                                <div style={{ fontSize: '18px', fontWeight: '800' }}>{area.intensity}</div>
                            </div>
                        )) : (
                            <div style={{ padding: '20px', color: '#888' }}>No geospatial data available.</div>
                        )}
                    </div>
                </div>

                <div className="gov-card">
                    <h3 style={{ borderBottom: '1px solid #eee', paddingBottom: '10px' }}>Citizen Sentiment Intelligence</h3>
                    <div style={{ display: 'flex', gap: '20px', alignItems: 'center', height: '140px' }}>
                        <div style={{ flex: 1, textAlign: 'center' }}>
                            <div style={{ color: 'red', fontSize: '28px', fontWeight: 'bold' }}>{aiInsights?.sentiment?.urgent}%</div>
                            <div style={{ fontSize: '12px', color: '#666' }}>Urgent/Escalated</div>
                        </div>
                        <div style={{ flex: 1, textAlign: 'center' }}>
                            <div style={{ color: 'orange', fontSize: '28px', fontWeight: 'bold' }}>{aiInsights?.sentiment?.frustrated}%</div>
                            <div style={{ fontSize: '12px', color: '#666' }}>Frustrated</div>
                        </div>
                        <div style={{ flex: 1, textAlign: 'center' }}>
                            <div style={{ color: 'green', fontSize: '28px', fontWeight: 'bold' }}>{aiInsights?.sentiment?.normal}%</div>
                            <div style={{ fontSize: '12px', color: '#666' }}>Constructive/Normal</div>
                        </div>
                    </div>
                    <div style={{ background: '#f5f5f5', height: '10px', borderRadius: '5px', overflow: 'hidden', display: 'flex' }}>
                        <div style={{ background: 'red', width: `${aiInsights?.sentiment?.urgent}%` }}></div>
                        <div style={{ background: 'orange', width: `${aiInsights?.sentiment?.frustrated}%` }}></div>
                        <div style={{ background: 'green', width: `${aiInsights?.sentiment?.normal}%` }}></div>
                    </div>
                </div>

                {/* row 2: GSI + GEWS */}
                <div className="gov-card">
                    <h3 style={{ borderBottom: '1px solid #eee', paddingBottom: '10px' }}>Governance Stress Index (GSI)</h3>
                    <div style={{ maxHeight: '250px', overflowY: 'auto' }}>
                        {aiInsights?.gsi?.map((item, i) => (
                            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #f9f9f9' }}>
                                <span>{item.districtName}</span>
                                <span style={{
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    fontSize: '12px',
                                    color: 'white',
                                    background: item.riskBand === 'Red' ? 'red' : item.riskBand === 'Orange' ? 'orange' : 'green'
                                }}>
                                    {item.gsiScore} GSI
                                </span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="gov-card">
                    <h3 style={{ borderBottom: '1px solid #eee', paddingBottom: '10px' }}>Early Warning System (GEWS)</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {aiInsights?.gews?.map((alert, i) => (
                            <div key={i} style={{ padding: '10px', borderLeft: `5px solid ${alert.riskLevel === 'Critical' ? 'red' : 'orange'}`, background: '#fffcfc' }}>
                                <div style={{ fontWeight: 'bold', display: 'flex', justifyContent: 'space-between' }}>
                                    <span>Potential Issue: {alert.predictedIssueType}</span>
                                    <span style={{ color: alert.riskLevel === 'Critical' ? 'red' : 'darkorange' }}>{alert.riskLevel} Risk</span>
                                </div>
                                <div style={{ fontSize: '12px', color: '#666' }}>Location: {alert.districtName} | Prob: {(alert.riskProbability * 100).toFixed(0)}%</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* row 3: Trends */}
                <div className="gov-card" style={{ gridColumn: '1 / -1' }}>
                    <h3 style={{ borderBottom: '1px solid #eee', paddingBottom: '10px' }}>System-Wide Complaint Velocity (7-Day)</h3>
                    <div style={{ display: 'flex', alignItems: 'flex-end', height: '180px', gap: '20px', padding: '10px 0' }}>
                        {trendData.map((day, idx) => (
                            <div key={idx} style={{ flex: 1, textAlign: 'center' }}>
                                <div style={{
                                    height: `${Math.min(day.count * 8, 140)}px`,
                                    background: 'var(--gov-primary)',
                                    width: '70%',
                                    margin: '0 auto',
                                    borderRadius: '4px 4px 0 0',
                                    position: 'relative'
                                }}>
                                    <span style={{ position: 'absolute', top: '-18px', left: '0', right: '0', fontSize: '11px', fontWeight: 'bold' }}>
                                        {day.count}
                                    </span>
                                </div>
                                <div style={{ marginTop: '8px', fontSize: '11px', color: '#666' }}>
                                    {format(new Date(day.date), 'dd MMM')}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* row 4: Efficiency Leaderboard */}
                <div className="gov-card" style={{ gridColumn: '1 / -1' }}>
                    <h3 style={{ borderBottom: '1px solid #eee', paddingBottom: '10px' }}>Departmental Performance Benchmarking</h3>
                    <table className="gov-table">
                        <thead>
                            <tr>
                                <th>Efficiency Score</th>
                                <th>Department Name</th>
                                <th>Compliance Grade</th>
                            </tr>
                        </thead>
                        <tbody>
                            {efficiencyScores.map((dept, idx) => (
                                <tr key={idx}>
                                    <td>
                                        <div style={{ fontWeight: 'bold', color: dept.score > 80 ? 'green' : dept.score < 60 ? 'red' : 'orange' }}>
                                            {dept.score}%
                                        </div>
                                    </td>
                                    <td>{dept.Department?.name || 'Unknown'} ({dept.Department?.code})</td>
                                    <td>
                                        <span className={`badge`} style={{
                                            background: dept.grade === 'A' ? 'green' : dept.grade === 'D' ? 'red' : 'orange',
                                            padding: '4px 10px', fontSize: '13px', color: 'white'
                                        }}>
                                            {dept.grade} Grade
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

            </div>
        </div>
    );
};

export default AnalyticsCommandCenter;
